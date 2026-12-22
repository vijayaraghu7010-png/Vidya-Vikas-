package com.vidyaavikas.erp;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;

/** Files and photos, victory-post cheers, feedback notes, HR's data download, gate registers and the homework SMS. */
@RestController
public class SchoolController {
    private final Store st;
    private final Auth auth;
    private final History hist;
    private final Views views;
    private final Grammar grammar;
    private final Gate gate;
    private final Sms sms;
    public SchoolController(Store st, Auth auth, History hist, Views views, Grammar grammar, Gate gate, Sms sms) {
        this.st = st; this.auth = auth; this.hist = hist; this.views = views; this.grammar = grammar; this.gate = gate; this.sms = sms;
    }

    @PostMapping("/api/upload")
    public void upload(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        if (sess.is("director")) throw Api.err(403, "The director's login is view only.");
        ObjectNode b = Api.body(req, 8 * 1024 * 1024);
        byte[] data;
        try { data = Base64.getMimeDecoder().decode(J.s(b, "data")); } catch (Exception e) { data = new byte[0]; }
        if (data.length == 0 || data.length > 5 * 1024 * 1024) throw Api.err(400, "Choose a file up to 5 MB.");
        String id = Auth.hex(Auth.randomBytes(9)), name = J.clip((J.t(b, "name") ? J.s(b, "name") : "file").replaceAll("[^\\w .()-]", "_"), 120);
        st.db.update("INSERT INTO uploads(id,name,type,size,data,uid,at) VALUES(?,?,?,?,?,?,?)", id, name, J.clip(J.t(b, "type") ? J.s(b, "type") : "application/octet-stream", 80),
            data.length, data, sess.uid(), J.iso());
        hist.add(sess, "change", "Files", "Uploaded file " + name, null, Api.ip(req));
        Api.ok(res, J.o("id", id, "name", name, "size", data.length));
    }

    /** grammar correction for a teacher's student feedback note (the Google key when set, else the built-in fixer) */
    @PostMapping("/api/grammar")
    public void grammar(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        Set<String> tok = st.locked(() -> tokens(sess));
        if (!(tok.contains("ci") || tok.contains("principal"))) throw Api.err(403, "Only class teachers and the principal can use this.");
        ObjectNode b = Api.body(req, 8192);
        Api.ok(res, grammar.correct(J.s(b, "text")));
    }
    Set<String> tokens(Sess sess) { Set<String> t = new HashSet<>(); J.parse(st.rules.tokens(sess.json())).values().forEach(x -> t.add(x.stringValue())); return t; }

    /** Tamil version of a feedback note, made once and kept with the note. Anyone who can see the note may ask. */
    @PostMapping("/api/feedback/tamil")
    public void tamil(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        ObjectNode b = Api.body(req, 4096);
        String id = J.s(b, "id");
        String[] e = st.locked(() -> {
            ObjectNode x = st.rules.feedbackSeen(id, sess.json()) ? J.find(st.get("FEEDBACK"), "id", id) : null;
            return x == null ? null : new String[]{J.s(x, "text"), J.s(x, "textTaSrc"), J.s(x, "textTa")};
        });
        if (e == null) throw Api.err(404, "This feedback is no longer there.");
        if (!e[0].isEmpty() && (!e[1].equals(e[0]) || e[2].isEmpty())) {
            String ta = grammar.toTamil(e[0]);
            if (ta == null || ta.isEmpty()) throw Api.err(503, "Tamil translation is not available right now.");
            st.locked(() -> {
                ObjectNode cur = J.find(st.get("FEEDBACK"), "id", id);
                if (cur != null && J.s(cur, "text").equals(e[0])) { cur.put("textTa", ta); cur.put("textTaSrc", e[0]); st.save("FEEDBACK"); }
            });
        }
        st.locked(() -> Api.ok(res, views.withState(J.obj(), "data", sess, List.of("FEEDBACK"))));
    }

    /** congratulate a victory post (tap again to take it back). Everyone who can see the post may do this, the director too. */
    @PostMapping("/api/cheer")
    public void cheer(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        ObjectNode b = Api.body(req, 4096);
        ObjectNode w = J.find(st.get("WINS"), "id", J.s(b, "id"));
        boolean fam = sess.family();
        boolean may = w != null && (fam ? st.rules.winForFamily(J.s(w, "id")) : !J.t(w, "hidden"));
        if (!may) throw Api.err(404, "This post is no longer there.");
        String name = J.s(auth.whoAmI(sess), "name");
        String n = fam ? (sess.parent() ? "Parent of " + name : name) : name;
        String r = fam ? (sess.parent() ? "parent" : "student") : (sess.is("office") && "principal".equals(sess.okey()) ? "principal" : sess.role());
        if (st.obj("CHEERS") == null) st.mem.put("CHEERS", J.obj());
        ObjectNode c = J.objOf(st.obj("CHEERS"), J.s(w, "id"));
        boolean on;
        if (c.has(sess.key())) { c.remove(sess.key()); on = false; }
        else { c.set(sess.key(), J.o("n", n, "r", r, "at", J.iso())); on = true; }
        st.save("CHEERS");
        Api.ok(res, views.withState(J.o("on", on), "data", sess, List.of("CHEERS")));
    }

    static boolean image(String type) { return type != null && type.matches("^image/(jpeg|png|webp)$"); }
    private Map<String, Object> file(String id) {
        List<Map<String, Object>> r = st.db.queryForList("SELECT * FROM uploads WHERE id=?", id);
        return r.isEmpty() ? null : r.get(0);
    }

    /** photos of victory posts: shown inside the page to everyone who may see the post */
    @GetMapping("/api/photo/{id:[a-f0-9]{18}}")
    public void photo(@RequestAttribute("sess") Sess sess, @PathVariable String id, HttpServletResponse res) {
        ObjectNode w = J.find(st.get("WINS"), "photo", id);
        boolean may = w != null && (sess.family() ? st.rules.winForFamily(J.s(w, "id")) : (!J.t(w, "hidden") || sess.is("principal") || J.s(w, "by").equals(sess.uid())));
        Map<String, Object> f = may ? file(id) : null;
        if (f == null || !image((String) f.get("type"))) throw Api.err(404, "Photo not found.");
        res.setHeader("Cache-Control", "private, max-age=86400");
        Api.bytes(res, 200, (String) f.get("type"), (byte[]) f.get("data"));
    }

    /** a student's photo, shown on the record sheet: from the admission documents, or the one the class teacher added */
    @GetMapping("/api/stuphoto/{id:ST\\d+}")
    public void stuphoto(@RequestAttribute("sess") Sess sess, @PathVariable String id, HttpServletResponse res) {
        if (sess.family()) throw Api.err(403, "Not allowed.");
        ObjectNode s = J.find(st.get("STUDENTS"), "id", id);
        JsonNode me = sess.is("teacher") ? Objects.requireNonNullElse(J.find(st.get("TEACHERS"), "id", sess.uid()), J.obj()) : J.obj();
        boolean may = s != null && (!sess.is("teacher") || J.s(me, "ct").equals(J.s(s, "cls")) || tokens(sess).contains("principal"));
        String pid = null;
        if (may) {
            JsonNode a = st.get("ASSESS") == null ? null : st.get("ASSESS").path(id).path("photo").get("id");
            pid = !J.t(a) ? (J.t(s.path("docs").path("photo").get("id")) ? J.s(s.path("docs").path("photo").get("id")) : null) : J.s(a);
        }
        Map<String, Object> f = pid != null ? file(pid) : null;
        if (f == null || !image((String) f.get("type"))) throw Api.err(404, "No photo.");
        res.setHeader("Cache-Control", "private, max-age=300");
        Api.bytes(res, 200, (String) f.get("type"), (byte[]) f.get("data"));
    }

    @GetMapping("/api/file/{id:[a-f0-9]{18}}")
    public void download(@RequestAttribute("sess") Sess sess, @PathVariable String id, HttpServletResponse res) {
        if (sess.family()) throw Api.err(403, "Not allowed.");
        Map<String, Object> f = file(id);
        if (f == null) throw Api.err(404, "File not found.");
        res.setHeader("Content-Disposition", "attachment; filename=\"" + String.valueOf(f.get("name")).replace("\"", "") + "\"");
        Api.bytes(res, 200, "application/octet-stream", (byte[]) f.get("data"));
    }

    /** HR: every record of the school, to download (passwords, sessions, salary and confidential health and counselling notes are never included) */
    @GetMapping("/api/hr/data")
    public void hrData(@RequestAttribute("sess") Sess sess, @RequestParam(name = "what", required = false) String what, HttpServletRequest req, HttpServletResponse res) {
        if (!(sess.is("principal") || (sess.is("office") && "hr".equals(sess.okey())))) throw Api.err(403, "Only HR and the principal can download all the data.");
        Set<String> NOT = Set.of("HEALTH", "COUNSEL", "EMAILS", "SEQ", "CERT_SEQ", "READ_BY", "MSG_LOG", "AUDIT", "SYS", "MAIL_SETUP", "CHECKLIST", "MODULES", "PAYRUNS", "PAYPLAN");
        ObjectNode out = J.obj();
        st.mem.forEach((n, v) -> {
            if (NOT.contains(n)) return;
            if (Set.of("TEACHERS", "OFFICE", "WORKERS").contains(n) && v.isArray()) {
                ArrayNode a = J.arr();
                for (JsonNode s : v.values()) { JsonNode c = s.deepCopy(); if (c.isObject()) { ((ObjectNode) c).remove("basic"); ((ObjectNode) c).remove("pay"); } a.add(c); }
                out.set(n, a);
            } else out.set(n, v);
        });
        hist.add(sess, "view", "All data", "Downloaded the school's data (" + J.clip(what == null || what.isEmpty() ? "everything" : what, 60) + ")", null, Api.ip(req));
        Api.ok(res, J.o("at", J.iso(), "data", out));
    }

    /** monthly gate registers: HR, principal, director, admin and security only */
    @GetMapping("/api/gate-report/{m}")
    public void gateReport(@RequestAttribute("sess") Sess sess, @PathVariable String m, @RequestParam(name = "m", required = false) String qm,
                           @RequestParam(name = "fmt", required = false) String fmt, HttpServletRequest req, HttpServletResponse res) {
        if (!m.matches("\\d{4}-\\d{2}|current")) throw Api.err(404, "Unknown request.");
        boolean ok = sess.is("principal") || sess.is("director") || (sess.is("office") && List.of("hr", "admin", "gate").contains(sess.okey()));
        if (!ok) throw Api.err(403, "Only HR, the principal and security can open gate registers.");
        List<JsonNode> rows;
        if (m.equals("current")) {
            m = qm != null && qm.matches("^\\d{4}-\\d{2}$") ? qm : Gate.ymNow();
            String mm = m;
            rows = st.list("GATELOG").stream().filter(x -> J.s(x, "date").startsWith(mm)).toList();
        } else {
            String r = gate.reportRows(m);
            if (r == null) throw Api.err(404, "No register for that month.");
            rows = J.items(J.parse(r));
        }
        rows = Gate.sorted(rows);
        if ("json".equals(fmt)) { ArrayNode a = J.arr(); rows.forEach(a::add); Api.ok(res, J.o("month", m, "name", Gate.monthName(m), "rows", a)); return; }
        hist.add(sess, "view", "Gate register", "Downloaded the gate register for " + Gate.monthName(m), null, Api.ip(req));
        res.setHeader("Content-Disposition", "attachment; filename=\"gate-register-" + m + ".csv\"");
        Api.bytes(res, 200, "text/csv; charset=utf-8", Gate.csv(rows).getBytes(StandardCharsets.UTF_8));
    }

    /** v69: a teacher sends today's homework SMS for a class now (otherwise it goes at the set time) */
    @PostMapping("/api/sms/homework")
    public void homeworkSms(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        ObjectNode b = Api.body(req, 2048);
        String cls = J.s(b, "cls");
        JsonNode me = Objects.requireNonNullElse(J.find(st.get("TEACHERS"), "id", sess.uid()), J.obj());
        boolean teaches = J.s(me, "ct").equals(cls);
        ObjectNode A = st.obj("ASSIGN");
        if (!teaches && A != null) for (var e : A.properties()) if (J.s(e.getValue()).equals(sess.uid()) && e.getKey().split("\\|")[0].equals(cls)) { teaches = true; break; }
        if (!teaches) teaches = st.list("HOMEWORK").stream().anyMatch(h -> J.s(h, "cls").equals(cls) && J.s(h, "by").equals(sess.uid()));
        if (!(sess.is("principal") || (sess.is("teacher") && teaches))) throw Api.err(403, "You can send homework SMS only for your own classes.");
        ObjectNode r = sms.sendHomework(cls, Sms.dayOf(), sess.uid());
        if (J.n(r, "n") == 0 && J.t(r, "why")) throw Api.err(400, J.s(r, "why"));
        hist.add(sess, "change", "Homework", "Sent today's homework SMS for " + cls + " to " + (long) J.n(r, "n") + " parents", null, Api.ip(req));
        sms.pumpSoon();
        Api.ok(res, views.withState(J.o("ok", true, "n", r.get("n"), "ready", sms.ready()), "data", sess, List.of("HOMEWORK")));
    }

    /* unknown requests */
    @RequestMapping("/api/mail/**")
    public void unknownMail(@RequestAttribute("sess") Sess sess) {
        if (!(sess.is("principal") || sess.admin())) throw Api.err(403, "Only the principal and the admin set up the school's email.");
        throw Api.err(404, "Unknown email request.");
    }
    @RequestMapping("/api/admin/**")
    public void unknownAdmin(@RequestAttribute("sess") Sess sess) {
        if (!sess.admin()) throw Api.err(403, "Only the admin login can do this.");
        throw Api.err(404, "Unknown admin request.");
    }
    @RequestMapping("/api/**")
    public void unknown() { throw Api.err(404, "Unknown request."); }
}
