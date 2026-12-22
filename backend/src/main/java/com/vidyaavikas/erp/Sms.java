package com.vidyaavikas.erp;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Free SMS to parents through the school's own phones (v69). Each phone (up to 20) runs the free, open-source
 * "SMS Gateway for Android" app (Apache-2.0, github.com/capcom6/android-sms-gateway) in Cloud server mode, all signed in
 * to one account. The ERP sends each SMS to one of the phones; the phone sends it from its own SIM, so the cost is only
 * the SIM's own SMS pack.
 *  - The account (username and password) is kept in the meta table on this computer only, never sent to browsers.
 *  - Every SMS goes through the table sms_out: waiting → handed to a phone → sent / delivered / failed.
 *  - Each phone has a daily limit (95 by default); the busiest phone is used last.
 *  - Homework: one SMS a day per family and class, with every subject set that day, at the set time (or "send now").
 */
@Component
public class Sms {
    static final String DEF_URL = "https://api.sms-gate.app/3rdparty/v1";
    private final Store st;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();
    private volatile boolean busy = false;
    public Sms(Store st) { this.st = st; }

    public static String dayOf() { return LocalDate.now().toString(); }
    public ObjectNode cfg() {
        ObjectNode c = J.o("url", DEF_URL, "user", "", "pass", "", "phones", J.arr(), "nums", J.arr(), "auto", true, "sendAt", "17:00", "last", "");
        try { JsonNode x = J.parse(Objects.requireNonNullElse(st.meta("sms"), "{}")); if (x.isObject()) x.properties().forEach(e -> c.set(e.getKey(), e.getValue())); } catch (Exception ignored) {}
        return c;
    }
    public void setCfg(ObjectNode c) { st.setMeta("sms", J.str(c)); }
    public boolean ready() { ObjectNode c = cfg(); return J.t(c, "user") && J.t(c, "pass") && J.items(c.get("phones")).stream().anyMatch(p -> J.t(p, "on")); }

    /** Indian numbers: 10 digits → +91…; keeps + numbers as they are */
    public static String norm(String p) {
        String s = (p == null ? "" : p).replaceAll("[^\\d+]", "");
        if (s.matches("^\\+\\d{10,15}$")) return s;
        String d = s.replaceAll("\\D", "");
        if (d.length() == 10) return "+91" + d;
        if (d.length() == 12 && d.startsWith("91")) return "+" + d;
        return null;
    }
    public JsonNode call(ObjectNode c, String method, String path, JsonNode body) throws Exception {
        String auth = "Basic " + Base64.getEncoder().encodeToString((J.s(c, "user") + ":" + J.s(c, "pass")).getBytes(StandardCharsets.UTF_8));
        String base = (J.t(c, "url") ? J.s(c, "url") : DEF_URL).replaceAll("/+$", "");
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create(base + path)).timeout(Duration.ofSeconds(15))
            .header("Authorization", auth).header("Content-Type", "application/json").header("Accept", "application/json");
        b.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(J.str(body)));
        HttpResponse<String> r;
        try { r = http.send(b.build(), HttpResponse.BodyHandlers.ofString()); }
        catch (java.net.http.HttpTimeoutException e) { throw new Exception("The SMS server did not answer in time."); }
        JsonNode j = null;
        try { j = r.body().isEmpty() ? null : J.parse(r.body()); } catch (Exception ignored) {}
        if (r.statusCode() / 100 != 2) {
            String m = j != null ? (J.t(j, "message") ? J.s(j, "message") : J.s(j, "error")) : "";
            throw new Exception(!m.isEmpty() ? m : "The SMS server answered " + r.statusCode());
        }
        return j;
    }

    /** put messages in the queue; returns how many were added */
    public int enqueue(List<ObjectNode> list, String kind, String ref) {
        int n = 0;
        long at = System.currentTimeMillis();
        String day = dayOf();
        for (ObjectNode m : list) {
            String to = norm(J.s(m, "to"));
            if (to == null || J.s(m, "text").trim().isEmpty()) continue;
            st.db.update("INSERT INTO sms_out(at,day,to_num,name,text,kind,ref,state) VALUES(?,?,?,?,?,?,?,'Waiting')", at, day, to, J.clip(J.s(m, "name"), 80),
                J.clip(J.s(m, "text"), 640), kind == null ? "" : kind, J.clip(ref == null ? "" : ref, 80));
            n++;
        }
        return n;
    }
    private Map<String, Integer> usedToday() {
        Map<String, Integer> used = new HashMap<>();
        st.db.query("SELECT device,COUNT(*) n FROM sms_out WHERE day=? AND device IS NOT NULL GROUP BY device", rs -> { used.put(rs.getString(1), rs.getInt(2)); }, dayOf());
        return used;
    }
    private static double lim(JsonNode p) { return J.n(p.get("limit"), 95); }
    private static JsonNode pickPhone(ObjectNode c, Map<String, Integer> used) {
        return J.items(c.get("phones")).stream().filter(p -> J.t(p, "on") && used.getOrDefault(J.s(p, "id"), 0) < lim(p))
            .min(Comparator.comparingDouble(p -> used.getOrDefault(J.s(p, "id"), 0) / lim(p))).orElse(null);
    }

    public synchronized void pump() {
        if (busy || !ready()) return;
        busy = true;
        try {
            ObjectNode c = cfg();
            Map<String, Integer> used = usedToday();
            for (Map<String, Object> m : st.db.queryForList("SELECT * FROM sms_out WHERE state='Waiting' ORDER BY id LIMIT ?", 30)) {
                JsonNode p = pickPhone(c, used);
                if (p == null) break; /* every phone is at its daily limit: the rest wait for tomorrow */
                long id = ((Number) m.get("id")).longValue();
                try {
                    ObjectNode body = J.o("textMessage", J.o("text", m.get("text")), "phoneNumbers", J.strings(List.of((String) m.get("to_num"))), "deviceId", J.s(p, "id"),
                        "withDeliveryReport", true, "ttl", 86400);
                    if (J.n(p.get("sim"), 0) != 0) body.put("simNumber", (int) J.n(p.get("sim")));
                    JsonNode r = call(c, "POST", "/messages", body);
                    st.db.update("UPDATE sms_out SET device=?,gwid=?,state=?,err=?,tries=tries+1,upd=? WHERE id=?", J.s(p, "id"),
                        r != null && J.t(r, "id") ? J.s(r, "id") : null, r != null && J.t(r, "state") ? J.s(r, "state") : "With the phone", null, System.currentTimeMillis(), id);
                    used.merge(J.s(p, "id"), 1, Integer::sum);
                } catch (Exception e) {
                    boolean fail = ((Number) Objects.requireNonNullElse(m.get("tries"), 0)).intValue() >= 2;
                    st.db.update("UPDATE sms_out SET device=?,gwid=?,state=?,err=?,tries=tries+1,upd=? WHERE id=?", null, null, fail ? "Failed" : "Waiting",
                        J.clip(String.valueOf(e.getMessage()), 160), System.currentTimeMillis(), id);
                    if (String.valueOf(e.getMessage()).matches("(?is).*(401|403|auth|credential).*")) break;
                }
            }
        } finally { busy = false; }
    }
    public void track() {
        if (!ready()) return;
        ObjectNode c = cfg();
        for (Map<String, Object> m : st.db.queryForList("SELECT * FROM sms_out WHERE gwid IS NOT NULL AND state IN ('With the phone','Pending','Processed','Sent') AND at>? ORDER BY id LIMIT 60",
            System.currentTimeMillis() - 2 * 86400_000L)) {
            try {
                JsonNode r = call(c, "GET", "/messages/" + URLEncoder.encode((String) m.get("gwid"), StandardCharsets.UTF_8).replace("+", "%20"), null);
                if (r != null && J.t(r, "state") && !J.s(r, "state").equals(m.get("state"))) {
                    JsonNode rec = J.items(r.get("recipients")).stream().findFirst().orElse(J.obj());
                    st.db.update("UPDATE sms_out SET state=?,err=?,upd=? WHERE id=?", J.s(r, "state"), J.t(rec, "error") ? J.clip(J.s(rec, "error"), 160) : null,
                        System.currentTimeMillis(), ((Number) m.get("id")).longValue());
                }
            } catch (Exception ignored) {}
        }
    }

    /* ---------- homework: one SMS per family and class, with every subject set today ---------- */
    static String clip(String s, int n) { s = s.replaceAll("\\s+", " ").trim(); return s.length() > n ? s.substring(0, n - 1) + "…" : s; }
    static String shortSub(String s) { return Map.of("Mathematics", "Maths", "Social Science", "Social", "Computer Sc.", "Computer", "Physical Education", "PE").getOrDefault(s, s); }
    private List<ObjectNode> homeworkFor(String cls, String day) {
        List<ObjectNode> l = new ArrayList<>();
        for (JsonNode h : st.list("HOMEWORK"))
            if (h.isObject() && J.s(h, "cls").equals(cls) && J.s(h, "day").equals(day) && !(h.has("sms") && h.get("sms").isBoolean() && !h.get("sms").booleanValue()) && !J.t(h, "smsAt"))
                l.add((ObjectNode) h);
        return l;
    }
    /** call with the records locked; returns {n, why} */
    public ObjectNode sendHomework(String cls, String day, String who) {
        List<ObjectNode> hw = homeworkFor(cls, day);
        if (hw.isEmpty()) return J.o("n", 0, "why", "No new homework to send for " + cls + " today.");
        List<JsonNode> kids = st.list("STUDENTS").stream().filter(s -> J.s(s, "cls").equals(cls)).toList();
        List<String> lines = hw.stream().map(h -> shortSub(J.s(h, "sub")) + ": " + clip(J.s(h, "text"), 70) + (J.t(h, "due") ? " (by " + J.s(h, "due") + ")" : "")).toList();
        Set<String> seen = new HashSet<>();
        List<ObjectNode> msgs = new ArrayList<>();
        for (JsonNode s : kids) {
            String to = norm(J.s(s, "phone"));
            if (to == null || !seen.add(to)) continue;
            String sibs = String.join(" & ", kids.stream().filter(x -> to.equals(norm(J.s(x, "phone")))).map(x -> J.t(x, "first") ? J.s(x, "first") : J.s(x, "name").split(" ")[0]).toList());
            String text = "Vidyaa Vikas homework " + cls + " for " + sibs + ": " + String.join("; ", lines);
            if (text.length() > 300) text = text.substring(0, 297) + "…";
            msgs.add(J.o("to", to, "name", J.s(s, "name"), "text", text));
        }
        int n = enqueue(msgs, "homework", cls + "|" + day);
        String at = LocalTime.now().format(DateTimeFormatter.ofPattern("hh:mm a", Locale.ENGLISH)).toLowerCase();
        for (ObjectNode h : hw) { h.put("smsAt", at); h.put("smsN", n); h.put("smsBy", who == null ? "auto" : who); }
        st.save("HOMEWORK");
        return J.o("n", n, "subjects", hw.size());
    }
    /** the daily homework SMS at the set time */
    void daily() {
        ObjectNode c = cfg();
        if (!J.t(c, "auto")) return;
        String day = dayOf(), hm = LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm"));
        if (J.s(c, "last").equals(day) || hm.compareTo(J.t(c, "sendAt") ? J.s(c, "sendAt") : "17:00") < 0) return;
        st.locked(() -> {
            Set<String> classes = new LinkedHashSet<>();
            for (JsonNode h : st.list("HOMEWORK"))
                if (h.isObject() && J.s(h, "day").equals(day) && !J.t(h, "smsAt") && !(h.has("sms") && h.get("sms").isBoolean() && !h.get("sms").booleanValue())) classes.add(J.s(h, "cls"));
            classes.forEach(cls -> sendHomework(cls, day, "auto"));
        });
        c.put("last", day); setCfg(c);
    }
    @Scheduled(fixedDelay = 15_000, initialDelay = 15_000)
    public void tick() {
        if (AppEnv.MULTI) return;
        try { daily(); } catch (Exception e) { System.err.println("sms daily: " + e.getMessage()); }
        try { pump(); } catch (Exception e) { System.err.println("sms: " + e.getMessage()); }
    }
    @Scheduled(fixedDelay = 120_000, initialDelay = 120_000)
    public void trackTick() { if (!AppEnv.MULTI) try { track(); } catch (Exception ignored) {} }

    public ObjectNode status() {
        ObjectNode c = cfg();
        Map<String, Integer> used = usedToday();
        ObjectNode counts = J.obj();
        st.db.query("SELECT state,COUNT(*) n FROM sms_out WHERE day=? GROUP BY state", rs -> { counts.put(rs.getString(1), rs.getInt(2)); }, dayOf());
        ArrayNode phones = J.arr();
        double cap = 0;
        for (JsonNode p : J.items(c.get("phones"))) {
            ObjectNode x = (ObjectNode) p.deepCopy(); x.put("today", used.getOrDefault(J.s(p, "id"), 0)); phones.add(x);
            if (J.t(p, "on")) cap += lim(p);
        }
        ArrayNode recent = J.arr();
        st.db.query("SELECT id,at,to_num,name,text,kind,device,state,err FROM sms_out ORDER BY id DESC LIMIT ?", rs -> {
            recent.add(J.o("id", rs.getLong(1), "at", rs.getLong(2), "to_num", rs.getString(3), "name", rs.getString(4), "text", rs.getString(5), "kind", rs.getString(6),
                "device", rs.getString(7) == null ? J.M.nullNode() : J.M.getNodeFactory().stringNode(rs.getString(7)), "state", rs.getString(8),
                "err", rs.getString(9) == null ? J.M.nullNode() : J.M.getNodeFactory().stringNode(rs.getString(9))));
        }, 60);
        return J.o("demo", AppEnv.MULTI, "url", J.s(c, "url"), "user", J.s(c, "user"), "hasPass", J.t(c, "pass"), "auto", J.t(c, "auto"), "sendAt", J.s(c, "sendAt"),
            "ready", ready(), "nums", c.get("nums"), "phones", phones, "counts", counts, "capacity", cap, "recent", recent);
    }
    public int findPhones() throws Exception {
        ObjectNode c = cfg();
        if (!J.t(c, "user") || !J.t(c, "pass")) throw new Exception("Save the SMS account first.");
        JsonNode list = call(c, "GET", "/devices", null);
        List<JsonNode> arr = list != null && list.isArray() ? J.items(list) : list != null ? J.items(list.get("devices")) : List.of();
        Map<String, JsonNode> old = new HashMap<>();
        J.items(c.get("phones")).forEach(p -> old.put(J.s(p, "id"), p));
        ArrayNode phones = J.arr();
        for (int i = 0; i < Math.min(40, arr.size()); i++) {
            JsonNode d = arr.get(i), o = old.getOrDefault(J.s(d, "id"), J.obj());
            phones.add(J.o("id", J.s(d, "id"), "name", J.t(o, "name") ? J.s(o, "name") : J.t(d, "name") ? J.s(d, "name") : "Phone " + (i + 1),
                "model", J.t(d, "name") ? J.s(d, "name") : J.s(d, "model"), "sim", J.t(o, "sim") ? o.get("sim") : J.M.getNodeFactory().numberNode(0),
                "limit", J.t(o, "limit") ? o.get("limit") : J.M.getNodeFactory().numberNode(95), "on", !J.none(o.get("on")) ? o.get("on").asBoolean() : i < 20,
                "seen", J.t(d, "lastSeen") ? J.s(d, "lastSeen") : J.s(d, "updatedAt")));
        }
        c.set("phones", phones); setCfg(c);
        return phones.size();
    }
    /** the school's 20 sender numbers (each SIM sits in one phone running the app) */
    public int setNums(JsonNode list) {
        ObjectNode c = cfg();
        Set<String> seen = new HashSet<>();
        ArrayNode out = J.arr();
        for (JsonNode x : J.items(list).stream().limit(20).toList()) {
            String n = norm(J.s(x, "n"));
            if (n == null || !seen.add(n)) continue;
            out.add(J.o("n", n, "label", J.clip(J.s(x, "label").trim(), 30)));
        }
        c.set("nums", out);
        ArrayNode phones = J.arr();
        for (JsonNode p : J.items(c.get("phones"))) { ObjectNode q = (ObjectNode) p.deepCopy(); if (J.t(q, "num") && !seen.contains(J.s(q, "num"))) q.put("num", ""); phones.add(q); }
        c.set("phones", phones); setCfg(c);
        return out.size();
    }
    public int retry() { return st.db.update("UPDATE sms_out SET state='Waiting',err=NULL,device=NULL,gwid=NULL WHERE state='Failed' AND at>?", System.currentTimeMillis() - 2 * 86400_000L); }
    public void pumpSoon() { Thread.ofVirtual().start(() -> { try { pump(); } catch (Exception ignored) {} }); }
}
