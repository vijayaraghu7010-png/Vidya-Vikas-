package com.vidyaavikas.erp;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.*;

/**
 * POST /api/sync: a browser sends its changes as small operations per record. Each record's changes are applied to a copy
 * and checked by the rules (rules.js guard); what passes is saved in one go, the server then does what follows by itself
 * (rules.js afterWrite: emails, approvals moving on), and the answer carries the records as this login may see them.
 */
@RestController
public class SyncController {
    /** v82: the admin runs the year-end promotion too. In the save that records a new promotion, the lists the
        promotion moves are checked as the principal's would be. */
    static final Set<String> PROMO_SET = Set.of("STUDENTS", "ALUMNI", "MARKS", "PROMO", "EXAMS", "LOCK", "PUBLISHED", "REMARKS", "TODAY_REG", "TODAY_REG_AN");

    private final Store st;
    private final History hist;
    private final Views views;
    private final Bin bin;
    private final Mailer mail;
    private final Push push;
    /** records whose changes can become phone notifications (v87) */
    static final java.util.Set<String> PUSH_WATCH = java.util.Set.of("MSG_LOG", "APPROVALS", "APPLICATIONS", "ENQUIRIES", "ADM_REQ", "EXAM_TT", "TEACHERS", "ROUTES", "SYS");
    public SyncController(Store st, History hist, Views views, Bin bin, Mailer mail, Push push) { this.st = st; this.hist = hist; this.views = views; this.bin = bin; this.mail = mail; this.push = push; }

    /** question papers first, approvals last (they look at purchases made in the same save) */
    static double rank(String n) { return switch (n) { case "SECTIONS" -> -2; case "QPAPERS" -> -1; case "APPROVALS" -> 1; case "TODAY_REG_AN" -> 0.5; default -> 0; }; }

    @PostMapping("/api/sync")
    public void sync(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        String ip = Api.ip(req);
        ObjectNode b = Api.body(req, 3 * 1024 * 1024);
        JsonNode changes = b.get("changes") != null && b.get("changes").isObject() ? b.get("changes") : J.obj();
        String sj = sess.json(), tokensJ = st.rules.tokens(sj);
        Set<String> tokens = new LinkedHashSet<>();
        J.parse(tokensJ).values().forEach(x -> tokens.add(x.stringValue()));
        Map<String, String> rejected = new LinkedHashMap<>();

        boolean promoRun = false;
        if (tokens.contains("admin") && changes.path("PROMO").isArray()) {
            try {
                JsonNode a = J.parse(st.rules.apply("PROMO", J.str(changes.get("PROMO"))));
                JsonNode cur = st.get("PROMO");
                int before = cur != null && cur.path("done").isArray() ? cur.get("done").size() : 0;
                promoRun = a != null && a.path("done").isArray() && a.get("done").size() == before + 1;
            } catch (Exception ignored) {}
        }
        String promoTokensJ = null;
        if (promoRun) {
            Set<String> p = new LinkedHashSet<>(tokens); p.remove("admin"); p.add("principal"); p.add("staff");
            promoTokensJ = J.str(J.strings(p));
        }

        /* first check everything on copies, then save in one go */
        st.rules.begin();
        List<Map.Entry<String, JsonNode>> order = new ArrayList<>(changes.properties());
        order.sort(Comparator.comparingDouble(e -> rank(e.getKey())));
        for (var e : order) {
            String name = e.getKey();
            JsonNode ops = e.getValue();
            if (!st.mem.containsKey(name) || name.equals("EMAILS")) { rejected.put(name, "This record can't be changed here."); continue; }
            if (!ops.isArray() || ops.isEmpty()) continue;
            String why = st.rules.check(name, J.str(ops), sj, promoRun && PROMO_SET.contains(name) ? promoTokensJ : tokensJ);
            if (!why.isEmpty()) rejected.put(name, why);
        }
        if (promoRun && rejected.keySet().stream().anyMatch(PROMO_SET::contains)) {
            st.rules.begin();
            throw Api.err(409, "The promotion could not be saved: " + rejected.values().iterator().next());
        }
        if (promoRun) hist.add(sess, "change", "Promotion", "The admin ran the year-end promotion", null, ip);

        JsonNode r = J.parse(st.rules.commit(sj, tokensJ, Mailer.nowText()));
        List<String> names = new ArrayList<>(), extra = new ArrayList<>(), touched = new ArrayList<>();
        r.get("names").values().forEach(x -> names.add(x.stringValue()));
        r.get("extra").values().forEach(x -> extra.add(x.stringValue()));
        if (!names.isEmpty()) {
            JsonNode data = r.get("data"), before = r.get("before"), counts = r.get("counts");
            for (String n : names) bin.toBin(sess, n, J.parse(before.get(n).stringValue()), J.parse(data.get(n).stringValue()));
            LinkedHashSet<String> all = new LinkedHashSet<>(names); all.addAll(extra);
            java.util.Map<String, JsonNode> pushBefore = new java.util.HashMap<>(), pushAfter = new java.util.HashMap<>();
            for (String n : all) if (PUSH_WATCH.contains(n)) { pushBefore.put(n, st.mem.get(n)); pushAfter.put(n, J.parse(data.get(n).stringValue())); }
            for (String n : all) st.mem.put(n, J.parse(data.get(n).stringValue()));
            st.save(all, false);
            if (!pushAfter.isEmpty()) push.afterSave(sess, pushBefore, pushAfter);
            touched.addAll(all);
            if (all.contains("EMAILS")) mail.flushSoon();
            /* history line: what this person said they did (audit lines), and what changed */
            List<String> said = new ArrayList<>();
            for (JsonNode o : J.items(changes.get("AUDIT"))) {
                if (!J.s(o, "o").equals("arradd")) continue;
                List<JsonNode> xs = new ArrayList<>(J.items(o.get("front"))); xs.addAll(J.items(o.get("back")));
                for (JsonNode x : xs) if (x != null && x.isObject() && J.t(x, "action") && !J.s(x, "action").matches("(?i)^(Logged in|Logged out|Signed in|Signed out)\\b.*")) said.add(J.s(x, "action"));
            }
            List<String> real = names.stream().filter(n -> !History.QUIET.contains(n)).toList();
            boolean famQuiet = sess.family() && real.stream().allMatch(n -> n.equals("NOTICES") || n.equals("EXAM_TT"));
            if ((!said.isEmpty() || !real.isEmpty()) && !(famQuiet && said.isEmpty())) {
                List<String> det = new ArrayList<>(), areas = new ArrayList<>();
                for (String n : real) {
                    JsonNode c = counts.get(n);
                    List<String> bits = new ArrayList<>();
                    if (J.n(c, "add") > 0) bits.add((long) J.n(c, "add") + " added");
                    if (J.n(c, "chg") > 0) bits.add((long) J.n(c, "chg") + " changed");
                    if (J.n(c, "del") > 0) bits.add((long) J.n(c, "del") + " removed");
                    String area = History.area(n);
                    det.add(area + (bits.isEmpty() ? " updated" : ": " + String.join(", ", bits)));
                    if (!areas.contains(area)) areas.add(area);
                }
                LinkedHashSet<String> ex = new LinkedHashSet<>();
                for (String n : extra) if (!History.QUIET.contains(n) && !names.contains(n)) ex.add(History.AREA.getOrDefault(n, n));
                ObjectNode detail = J.o("changes", J.strings(det), "server", ex.isEmpty() ? null : "The server then updated: " + String.join(", ", ex));
                hist.add(sess, "change", areas.isEmpty() ? "Activity" : String.join(", ", areas), !said.isEmpty() ? String.join(" · ", said) : String.join(" · ", det), detail, ip);
            }
        }
        rejected.forEach((n, why) -> hist.add(sess, "blocked", History.AREA.getOrDefault(n, n), "Blocked: " + why, null, ip));
        LinkedHashSet<String> back = new LinkedHashSet<>(touched);
        rejected.keySet().stream().filter(st.mem::containsKey).forEach(back::add);
        ObjectNode rj = J.obj();
        rejected.forEach(rj::put);
        ObjectNode o = J.o("rev", st.revno, "rejected", rj);
        views.withState(o, "data", sess, back);
        if (back.contains("MARKS")) o.set("extra", views.extrasFor(sess));
        Api.ok(res, o);
    }
    @SuppressWarnings("unused") private static ArrayNode unused() { return null; }
}
