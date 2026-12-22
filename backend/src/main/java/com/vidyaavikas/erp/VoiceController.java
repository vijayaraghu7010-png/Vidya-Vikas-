package com.vidyaavikas.erp;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Voice notes between staff (v76): any staff login records a short voice note and sends it to another staff member.
 * Parents and students have no access. Kept in its own table, never in the shared data. Up to 3 minutes and 3 MB a note;
 * notes older than 180 days are removed. "Heard" is set when the receiver first plays it. The sender may delete a note.
 */
@RestController
public class VoiceController {
    static final int MAX_BYTES = 3 * 1024 * 1024, MAX_SEC = 180, KEEP_DAYS = 180;
    static final Set<String> GONE_ROLES = Set.of("accounts");
    static final Map<String, String> OKEY_T = Map.ofEntries(Map.entry("principal", "Principal"), Map.entry("hr", "HR"), Map.entry("gate", "Gate security"), Map.entry("librarian", "Librarian"),
        Map.entry("nurse", "Nurse / counsellor"), Map.entry("front", "Front office"), Map.entry("transport", "Transport head"), Map.entry("exam", "Exam work"), Map.entry("stores", "Stores"),
        Map.entry("admin", "Admin"), Map.entry("warden", "Hostel warden"));

    private final Store st;
    private final History hist;
    private long lastClean = 0;
    private final Push push;
    public VoiceController(Store st, History hist, Push push) { this.st = st; this.hist = hist; this.push = push; }

    static void staff(Sess s) { if (s.family()) throw Api.err(403, "Voice notes are for school staff only."); }

    /** everyone who can receive a voice note: the director, the principal, every teacher and every office login still in use */
    ArrayNode people() {
        ArrayNode out = J.arr();
        out.add(J.o("id", "director", "n", "Director", "r", "Director"));
        for (JsonNode o : st.list("OFFICE")) if (!GONE_ROLES.contains(J.s(o, "okey")) && !J.t(o, "left"))
            out.add(J.o("id", J.s(o, "id"), "n", J.s(o, "n"), "r", OKEY_T.getOrDefault(J.s(o, "okey"), J.s(o, "okey"))));
        for (JsonNode t : st.list("TEACHERS")) if (!J.t(t, "left")) {
            List<String> subs = J.items(t.get("subs")).stream().map(J::s).toList();
            out.add(J.o("id", J.s(t, "id"), "n", J.s(t, "n"), "r", "Faculty" + (J.t(t, "ct") ? " · class in-charge " + J.s(t, "ct") : "") + (subs.isEmpty() ? "" : " · " + String.join(", ", subs))));
        }
        return out;
    }
    String nameOf(String uid) { for (JsonNode p : people().values()) if (J.s(p, "id").equals(uid)) return J.s(p, "n"); return uid; }
    static ObjectNode row(Map<String, Object> r) {
        ObjectNode o = J.o("id", r.get("id"), "at", ((Number) r.get("at")).longValue(), "from", r.get("from_uid"), "to", r.get("to_uid"));
        Object d = r.get("dur");
        if (d == null) o.putNull("dur"); else o.put("dur", ((Number) d).doubleValue());
        Object h = r.get("heard");
        if (h == null || ((Number) h).longValue() == 0) o.putNull("heard"); else o.put("heard", ((Number) h).longValue());
        return o;
    }
    private Map<String, Object> one(String id) { List<Map<String, Object>> r = st.db.queryForList("SELECT * FROM voice WHERE id=?", id); return r.isEmpty() ? null : r.get(0); }

    @GetMapping("/api/voice")
    public void list(@RequestAttribute("sess") Sess sess, HttpServletResponse res) {
        staff(sess);
        long t = System.currentTimeMillis();
        if (t - lastClean >= 3600_000) { lastClean = t; st.db.update("DELETE FROM voice WHERE at<?", t - KEEP_DAYS * 86400_000L); }
        String me = sess.uid();
        ArrayNode people = J.arr();
        for (JsonNode p : people().values()) if (!J.s(p, "id").equals(me)) people.add(p);
        ArrayNode items = J.arr();
        st.db.queryForList("SELECT id,at,from_uid,to_uid,dur,heard FROM voice WHERE from_uid=? OR to_uid=? ORDER BY at DESC LIMIT 600", me, me).forEach(r -> items.add(row(r)));
        Integer unread = st.db.queryForObject("SELECT COUNT(*) FROM voice WHERE to_uid=? AND heard IS NULL", Integer.class, me);
        Api.ok(res, J.o("me", me, "people", people, "items", items, "unread", unread));
    }
    @GetMapping("/api/voice/unread")
    public void unread(@RequestAttribute("sess") Sess sess, HttpServletResponse res) {
        staff(sess);
        String me = sess.uid();
        Map<String, Object> u = st.db.queryForMap("SELECT COUNT(*) n,MAX(at) last FROM voice WHERE to_uid=? AND heard IS NULL", me);
        long n = ((Number) u.get("n")).longValue();
        String from = "";
        if (n > 0) {
            List<String> lf = st.db.queryForList("SELECT from_uid FROM voice WHERE to_uid=? AND heard IS NULL ORDER BY at DESC LIMIT 1", String.class, me);
            if (!lf.isEmpty()) from = nameOf(lf.get(0));
        }
        Api.ok(res, J.o("n", n, "last", u.get("last") == null ? 0L : ((Number) u.get("last")).longValue(), "from", from));
    }
    @PostMapping("/api/voice")
    public void send(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        staff(sess);
        String me = sess.uid();
        ObjectNode b = Api.body(req, (long) (MAX_BYTES * 1.4 + 4096));
        String to = J.s(b, "to");
        if (to.equals(me)) throw Api.err(400, "Choose someone else to send it to.");
        if (people().values().stream().noneMatch(p -> J.s(p, "id").equals(to))) throw Api.err(400, "That person is not on the staff list.");
        String type = J.s(b, "type").split(";")[0];
        if (!type.matches("^audio/(webm|ogg|mp4|mpeg|aac|x-m4a|wav)$")) throw Api.err(400, "This recording type is not supported.");
        byte[] data;
        try { data = Base64.getMimeDecoder().decode(J.s(b, "data")); } catch (Exception e) { data = new byte[0]; }
        if (data.length < 200) throw Api.err(400, "The recording is empty. Please record again.");
        if (data.length > MAX_BYTES) throw Api.err(400, "The voice note is too long. Keep it under 3 minutes.");
        double dur = Math.max(0, Math.min(MAX_SEC + 5, J.n(b.get("dur"), 0)));
        String id = Auth.hex(Auth.randomBytes(9));
        long at = System.currentTimeMillis();
        st.db.update("INSERT INTO voice(id,at,from_uid,to_uid,dur,type,size,data,heard) VALUES(?,?,?,?,?,?,?,?,NULL)", id, at, me, to, dur, type, data.length, data);
        hist.add(sess, "change", "Voice notes", "Sent a voice note to " + nameOf(to) + " (" + Math.round(dur) + " s)", null, Api.ip(req));
        push.voice(me, nameOf(me), to);
        ObjectNode item = J.o("id", id, "at", at, "from", me, "to", to);
        item.put("dur", dur); item.putNull("heard");
        Api.ok(res, J.o("item", item));
    }
    static final Pattern RANGE = Pattern.compile("^bytes=(\\d*)-(\\d*)$");
    @GetMapping("/api/voice/{id:[a-f0-9]{18}}/audio")
    public void audio(@RequestAttribute("sess") Sess sess, @PathVariable String id, HttpServletRequest req, HttpServletResponse res) {
        staff(sess);
        String me = sess.uid();
        Map<String, Object> r = one(id);
        if (r == null || (!me.equals(r.get("from_uid")) && !me.equals(r.get("to_uid")))) throw Api.err(404, "Voice note not found.");
        if (me.equals(r.get("to_uid")) && r.get("heard") == null) st.db.update("UPDATE voice SET heard=? WHERE id=? AND heard IS NULL", System.currentTimeMillis(), id);
        byte[] buf = (byte[]) r.get("data");
        int size = buf.length;
        String type = (String) r.get("type");
        res.setHeader("Accept-Ranges", "bytes");
        res.setHeader("Cache-Control", "private, max-age=3600");
        Matcher m = RANGE.matcher(Objects.requireNonNullElse(req.getHeader("range"), ""));
        if (m.matches() && (!m.group(1).isEmpty() || !m.group(2).isEmpty())) {
            long s = !m.group(1).isEmpty() ? Long.parseLong(m.group(1)) : size - Long.parseLong(m.group(2));
            long e = !m.group(1).isEmpty() && !m.group(2).isEmpty() ? Long.parseLong(m.group(2)) : size - 1;
            if (s < 0) s = 0;
            if (e >= size) e = size - 1;
            if (s > e) { res.setHeader("Content-Range", "bytes */" + size); res.setContentType(type); res.setStatus(416); return; }
            res.setHeader("Content-Range", "bytes " + s + "-" + e + "/" + size);
            Api.bytes(res, 206, type, Arrays.copyOfRange(buf, (int) s, (int) e + 1));
            return;
        }
        Api.bytes(res, 200, type, buf);
    }
    @PostMapping("/api/voice/{id:[a-f0-9]{18}}/heard")
    public void heard(@RequestAttribute("sess") Sess sess, @PathVariable String id, HttpServletResponse res) {
        staff(sess);
        Map<String, Object> r = one(id);
        if (r != null && sess.uid().equals(r.get("to_uid"))) st.db.update("UPDATE voice SET heard=? WHERE id=? AND heard IS NULL", System.currentTimeMillis(), id);
        Api.ok(res, J.o("ok", true));
    }
    @PostMapping("/api/voice/{id:[a-f0-9]{18}}/delete")
    public void delete(@RequestAttribute("sess") Sess sess, @PathVariable String id, HttpServletRequest req, HttpServletResponse res) {
        staff(sess);
        Map<String, Object> r = one(id);
        if (r == null || !sess.uid().equals(r.get("from_uid"))) throw Api.err(403, "You can delete only the voice notes you sent.");
        st.db.update("DELETE FROM voice WHERE id=?", id);
        hist.add(sess, "change", "Voice notes", "Deleted a voice note sent to " + nameOf((String) r.get("to_uid")), null, Api.ip(req));
        Api.ok(res, J.o("ok", true));
    }
    @RequestMapping("/api/voice/**")
    public void unknown(@RequestAttribute("sess") Sess sess) { staff(sess); throw Api.err(404, "Unknown request."); }
}
