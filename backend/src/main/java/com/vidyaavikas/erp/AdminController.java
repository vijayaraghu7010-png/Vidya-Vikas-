package com.vidyaavikas.erp;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;

/** The admin login: logins, the bin, backups, new staff logins, approved new faculty, SMS phones and the paper-writing services. */
@RestController
public class AdminController {
    private final Store st;
    private final Auth auth;
    private final History hist;
    private final Views views;
    private final Mailer mail;
    private final Sms sms;
    private final Brain brain;
    private final Housekeeping hk;
    public AdminController(Store st, Auth auth, History hist, Views views, Mailer mail, Sms sms, Brain brain, Housekeeping hk) {
        this.st = st; this.auth = auth; this.hist = hist; this.views = views; this.mail = mail; this.sms = sms; this.brain = brain; this.hk = hk;
    }
    static void admin(Sess s) { if (!s.admin()) throw Api.err(403, "Only the admin login can do this."); }

    /* ---------------- v80: the paper-writing services (keys are never sent back) ---------------- */
    @GetMapping("/api/admin/writers")
    public void writers(@RequestAttribute("sess") Sess sess, HttpServletResponse res) {
        if (!sess.admin()) throw Api.err(403, "Only the admin can change this.");
        Api.ok(res, J.o("list", brain.status(), "services", brain.services(), "host", AppEnv.MULTI ? "vercel" : "school"));
    }
    @PostMapping("/api/admin/writers")
    public void writersSet(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        if (!sess.admin()) throw Api.err(403, "Only the admin can change this.");
        ObjectNode b = Api.body(req, 4096);
        String id = J.s(b, "id");
        if (!brain.known(id)) throw Api.err(400, "Unknown service.");
        if (J.t(b, "test")) { ObjectNode t = brain.test(id); Api.ok(res, J.o("test", t, "list", brain.status())); return; }
        String key = J.s(b, "key").trim();
        if (!key.isEmpty() && (key.length() < 10 || key.matches("(?s).*\\s.*"))) throw Api.err(400, "That key does not look right. Copy it again.");
        st.locked(() -> brain.setKey(id, key));
        hist.add(sess, "change", "Paper writing", (key.isEmpty() ? "Removed the key for " : "Added a key for ") + id, null, Api.ip(req));
        ObjectNode t = key.isEmpty() ? null : brain.test(id);
        ObjectNode o = J.o("list", brain.status());
        if (t == null) o.putNull("test"); else o.set("test", t);
        Api.ok(res, o);
    }

    /* ---------------- logins ---------------- */
    @GetMapping("/api/admin/accounts")
    public void accounts(@RequestAttribute("sess") Sess sess, HttpServletResponse res) { admin(sess); Api.ok(res, J.o("rows", auth.accounts())); }

    @PostMapping({"/api/admin/reset", "/api/admin/lock", "/api/admin/signout"})
    public void loginAction(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        admin(sess);
        String ip = Api.ip(req), uri = req.getRequestURI();
        ObjectNode b = Api.body(req, 4096);
        ObjectNode a = auth.accountOf(J.s(b, "key"));
        if (a == null) throw Api.err(404, "No such login.");
        if (J.t(a, "protect")) throw Api.err(403, J.s(a, "kind").equals("director") ? "The director's login is changed only by the director." : "The admin's own login is changed from My account.");
        String key = J.s(a, "key"), uid = J.s(a, "uid"), name = J.s(a, "name");
        boolean parent = J.s(a, "kind").equals("parent");
        if (uri.endsWith("/reset")) {
            String pw = Auth.newPassword();
            auth.setPw(key, pw); auth.dropAll(uid, parent);
            hist.add(sess, "security", "Security", "Reset the password of " + name + " (" + key + ")", null, ip);
            Api.ok(res, J.o("ok", true, "password", pw)); return;
        }
        if (uri.endsWith("/lock")) {
            boolean on = J.t(b, "on");
            if (on) { auth.locks.add(key); auth.dropAll(uid, parent); } else auth.locks.remove(key);
            auth.saveLocks();
            hist.add(sess, "security", "Security", (on ? "Locked" : "Unlocked") + " the login of " + name + " (" + key + ")", null, ip);
            Api.ok(res, J.o("ok", true)); return;
        }
        int n = auth.dropAll(uid, parent);
        hist.add(sess, "security", "Security", "Signed out " + name + " (" + key + ") on " + n + " device(s)", null, ip);
        Api.ok(res, J.o("ok", true, "n", n));
    }

    static Map<String, String> loginWhere(Store st, JsonNode s) {
        if (J.find(st.get("TEACHERS"), "id", J.s(s, "id")) != null) return Map.of("page", "/", "tab", "Faculty");
        String k = J.s(s, "okey");
        if (k.equals("exam")) return Map.of("page", "/examcell", "tab", "Exam work");
        if (k.equals("admin")) return Map.of("page", "/admin", "tab", "Admin");
        if (k.equals("principal")) return Map.of("page", "/", "tab", "Principal");
        return Map.of("page", "/", "tab", "Office staff");
    }

    /** new staff: make a login password for each and email it with their username */
    @PostMapping("/api/admin/welcome")
    public void welcome(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        admin(sess);
        ObjectNode b = Api.body(req, 65536);
        List<String> ids = J.items(b.get("ids")).stream().map(J::s).distinct().limit(500).toList();
        String proto = Objects.requireNonNullElse(req.getHeader("x-forwarded-proto"), "").split(",")[0];
        String origin = (proto.isEmpty() ? "http" : proto) + "://" + Objects.requireNonNullElse(req.getHeader("host"), "localhost").replaceAll("[^\\w.:-]", "");
        boolean ready = mail.ready();
        ObjectNode cfg = mail.cfg();
        ArrayNode out = J.arr();
        String from = J.s(auth.whoAmI(sess), "name");
        for (String id : ids) {
            JsonNode s = st.locked(() -> {
                ObjectNode x = J.find(st.get("TEACHERS"), "id", id);
                return x != null ? x.deepCopy() : Optional.ofNullable(J.find(st.get("OFFICE"), "id", id)).map(ObjectNode::deepCopy).orElse(null);
            });
            if (s == null) { out.add(J.o("id", id, "ok", false, "why", "Not a staff login (support staff don't log in).")); continue; }
            if (J.s(s, "okey").equals("admin") && J.s(s, "id").equals(sess.uid())) { out.add(J.o("id", id, "n", J.s(s, "n"), "ok", false, "why", "Your own login is changed from My account.")); continue; }
            String pw = Auth.newPassword();
            Map<String, String> w = loginWhere(st, s);
            auth.setPw(J.s(s, "id"), pw);
            st.db.update("DELETE FROM sessions WHERE uid=?", J.s(s, "id"));
            String text = "Dear " + J.s(s, "n") + ",\n\nYour login for the Vidyaa Vikas school ERP is ready.\n\nWebsite: " + origin + w.get("page") + "\nLogin tab: " + w.get("tab")
                + "\nUsername (staff ID): " + J.s(s, "id") + "\nPassword: " + pw + "\n\nPlease change the password after you log in (My profile → Password). Do not share it with anyone.\n\nSchool office";
            boolean sent = false;
            String why = "", email = J.s(s, "email");
            if (email.isEmpty() || !Mailer.okAddr(email)) why = "No email address on record.";
            else if (!ready) why = "The school's mail account is not set up yet.";
            else { try { mail.send(cfg, email, J.s(s, "n"), "Your school ERP login", text); sent = true; } catch (Exception e) { why = e.getMessage(); } }
            boolean sentF = sent; String whyF = why;
            st.locked(() -> {
                long gen = st.nextSeq("GEN", 1);
                st.arr("EMAILS").insert(0, J.o("id", "EM-" + gen, "to", J.s(s, "id"), "toName", J.s(s, "n"), "addr", email, "subject", "Your school ERP login",
                    "body", text.replace(pw, "•••••••• (not kept)"), "at", Mailer.nowText(), "from", from, "secret", true, "status", sentF ? Mailer.stamp() : "Not sent: " + whyF));
            });
            out.add(J.o("id", J.s(s, "id"), "n", J.s(s, "n"), "email", email, "login", w.get("tab") + " · " + origin + w.get("page"), "ok", true, "sent", sent, "why", why, "password", sent ? null : pw));
        }
        st.locked(() -> {
            st.save("EMAILS", "SEQ");
            long okN = out.values().stream().filter(x -> J.t(x, "ok")).count(), sentN = out.values().stream().filter(x -> J.t(x, "sent")).count();
            hist.add(sess, "security", "Security", "Made new logins for " + okN + " staff (" + sentN + " emailed)", null, Api.ip(req));
            Api.ok(res, views.withState(J.o("rows", out, "ready", ready), "data", sess, List.of("EMAILS")));
        });
    }

    /* ---------------- the bin ---------------- */
    @GetMapping("/api/admin/bin")
    public void bin(@RequestAttribute("sess") Sess sess, HttpServletResponse res) {
        admin(sess);
        ArrayNode rows = J.arr();
        st.db.query("SELECT id,at,coll,k,label,uid,name,length(item) AS size FROM bin ORDER BY id DESC LIMIT 1000", rs -> {
            ObjectNode o = J.o("id", rs.getLong("id"), "at", rs.getLong("at"), "coll", rs.getString("coll"));
            if (rs.getString("k") == null) o.putNull("k"); else o.put("k", rs.getString("k"));
            o.put("label", rs.getString("label")); o.put("uid", rs.getString("uid")); o.put("name", rs.getString("name")); o.put("size", rs.getLong("size"));
            o.put("area", History.area(rs.getString("coll")));
            rows.add(o);
        });
        Api.ok(res, J.o("rows", rows, "days", (long) J.n(st.sys().get("binDays"), 30)));
    }
    @PostMapping({"/api/admin/bin/restore", "/api/admin/bin/forget"})
    public void binAction(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        admin(sess);
        String ip = Api.ip(req);
        ObjectNode b = Api.body(req, 4096);
        List<Map<String, Object>> rr = st.db.queryForList("SELECT * FROM bin WHERE id=?", (long) J.n(b.get("id"), 0));
        if (rr.isEmpty()) throw Api.err(404, "That item is no longer in the bin.");
        Map<String, Object> row = rr.get(0);
        long id = ((Number) row.get("id")).longValue();
        String coll = (String) row.get("coll"), label = (String) row.get("label"), k = (String) row.get("k");
        if (req.getRequestURI().endsWith("/forget")) {
            st.db.update("DELETE FROM bin WHERE id=?", id);
            hist.add(sess, "security", "Deleted items", "Removed for good from the bin: " + label + " (" + History.AREA.getOrDefault(coll, coll) + ")", null, ip);
            Api.ok(res, J.o("ok", true)); return;
        }
        JsonNode cur = st.get(coll), x = J.parse((String) row.get("item"));
        if (cur == null) throw Api.err(400, "That record no longer exists.");
        if (cur.isArray()) {
            for (JsonNode y : cur.values()) {
                if (y != null && x != null && x.isObject() && ((!J.none(x.get("id")) && J.s(y, "id").equals(J.s(x, "id")) && !J.none(y.get("id")))
                    || (!J.none(x.get("rc")) && !J.none(y.get("rc")) && J.s(y, "rc").equals(J.s(x, "rc"))) || (!J.none(x.get("acc")) && !J.none(y.get("acc")) && J.s(y, "acc").equals(J.s(x, "acc")))))
                    throw Api.err(409, "Something with the same number is already back in the list.");
            }
            ((ArrayNode) cur).add(x);
        } else {
            if (k == null) throw Api.err(400, "This item can't be put back.");
            if (cur.has(k)) throw Api.err(409, "There is already an entry for " + k + ". Remove it first if you want the old one back.");
            ((ObjectNode) cur).set(k, x);
        }
        st.db.update("DELETE FROM bin WHERE id=?", id);
        st.save(coll);
        hist.add(sess, "change", History.AREA.getOrDefault(coll, coll), "Put back from the bin: " + label, null, ip);
        Api.ok(res, views.withState(J.o("ok", true), "data", sess, List.of(coll)));
    }

    /* ---------------- backups ---------------- */
    @GetMapping("/api/admin/backups")
    public void backups(@RequestAttribute("sess") Sess sess, HttpServletResponse res) {
        admin(sess);
        ArrayNode rows = J.arr();
        Housekeeping.list().forEach(x -> rows.add(J.o("file", x.file(), "size", x.size(), "at", x.at())));
        Api.ok(res, J.o("rows", rows, "folder", Housekeeping.backups().toString()));
    }
    @PostMapping("/api/admin/backup")
    public void backup(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) throws Exception {
        admin(sess);
        String f = hk.makeBackup();
        hist.add(sess, "security", "Backup", "Made a backup " + f, null, Api.ip(req));
        Api.ok(res, J.o("ok", true, "file", f));
    }
    @GetMapping("/api/admin/backup")
    public void backupGet(@RequestAttribute("sess") Sess sess, @RequestParam(name = "f", required = false) String f, HttpServletRequest req, HttpServletResponse res) throws Exception {
        admin(sess);
        if (f == null || !f.matches("^erp-[\\d-]+\\.db$")) throw Api.err(400, "Bad file name.");
        Path full = Housekeeping.backups().resolve(f);
        if (!Files.exists(full)) throw Api.err(404, "Not found.");
        hist.add(sess, "security", "Backup", "Downloaded backup " + f, null, Api.ip(req));
        res.setHeader("Content-Disposition", "attachment; filename=\"" + f + "\"");
        Api.bytes(res, 200, "application/octet-stream", Files.readAllBytes(full));
    }
    @GetMapping("/api/admin/export")
    public void export(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        admin(sess);
        ObjectNode o = J.o("exported", J.iso());
        for (String n : List.of("STUDENTS", "TEACHERS", "OFFICE", "BOARDS", "ASSIGN", "EXAMS", "MARKS", "PAYMENTS", "CONCESSIONS", "ROUTES", "BOOKS", "EXAM_TT"))
            if (st.mem.containsKey(n)) o.set(n, st.get(n));
        hist.add(sess, "security", "Backup", "Exported the main records as a file", null, Api.ip(req));
        res.setHeader("Content-Disposition", "attachment; filename=\"vidyaa-vikas-records.json\"");
        Api.bytes(res, 200, "application/json; charset=utf-8", J.M.writerWithDefaultPrettyPrinter().writeValueAsBytes(o));
    }

    /* ---------------- v66: a faculty member the director approved: details, employee ID and password ---------------- */
    @PostMapping("/api/admin/hire")
    public void hire(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        admin(sess);
        ObjectNode b = Api.body(req, 16384);
        ObjectNode ap = J.find(st.get("APPROVALS"), "id", J.s(b, "ap"));
        if (ap == null || !J.s(ap, "type").equals("hire") || !J.s(ap, "status").equals("done") || !J.s(ap, "result").equals("Approved") || !J.t(ap.path("data"), "short"))
            throw Api.err(400, "This request is not an approved new faculty.");
        ObjectNode d = (ObjectNode) ap.get("data");
        if (J.t(d, "empId")) throw Api.err(409, "This faculty member already has the ID " + J.s(d, "empId") + ".");
        String id = J.s(b, "id").trim().toUpperCase(), pw = J.s(b, "password");
        if (!id.matches("^EMP-\\d{3,4}$")) throw Api.err(400, "The employee ID must look like EMP-261.");
        for (String c : List.of("TEACHERS", "OFFICE", "WORKERS")) for (JsonNode s : st.list(c)) if (J.s(s, "id").toUpperCase().equals(id)) throw Api.err(409, id + " is already used. Choose another ID.");
        if (pw.length() < 8 || pw.length() > 64) throw Api.err(400, "Use a password of at least 8 characters.");
        List<String> subs = (b.path("subs").isArray() ? J.items(b.get("subs")).stream().map(J::s).toList() : Arrays.asList(J.s(b, "subs").split(",")))
            .stream().map(x -> J.clip(x.trim(), 200)).filter(x -> !x.isEmpty()).limit(8).toList();
        if (subs.isEmpty()) throw Api.err(400, "Choose at least one subject.");
        String board = List.of("both", "CBSE", "Matric").contains(J.s(b, "board")) ? J.s(b, "board") : "both";
        int pe = Migrations.parseIntJs(J.s(b, "exp"));
        ObjectNode t = J.o("id", id, "n", J.S(d.get("n"), 200), "qual", J.S(d.get("qual"), 200).isEmpty() ? "—" : J.S(d.get("qual"), 200), "basic", J.n(d.get("basic"), 0),
            "subs", J.strings(subs), "board", board, "exp", Math.max(0, Math.min(50, pe == Integer.MIN_VALUE ? 0 : pe)),
            "joined", J.S(b.get("joined"), 200).isEmpty() ? "—" : J.S(b.get("joined"), 200), "phone", J.S(b.get("phone"), 200), "email", J.S(b.get("email"), 200),
            "addr", J.S(b.get("addr"), 200), "gender", J.s(b, "gender").equals("F") ? "F" : J.s(b, "gender").equals("M") ? "M" : "", "dob", J.S(b.get("dob"), 200),
            "emName", J.S(b.get("emName"), 200), "emPhone", J.S(b.get("emPhone"), 200), "tet", J.S(b.get("tet"), 200).isEmpty() ? "—" : J.S(b.get("tet"), 200),
            "tetTill", J.S(b.get("tetTill"), 200).isEmpty() ? "—" : J.S(b.get("tetTill"), 200), "police", "Pending", "train", 0,
            "duties", J.o("tt", false, "et", false, "obs", false), "hireAp", J.s(ap, "id"));
        st.arr("TEACHERS").add(t);
        st.obj("LEAVE_BAL").set(id, J.o("CL", 12, "SL", 12, "EL", 0));
        d.put("empId", id); d.put("setupAt", J.iso()); d.put("setupBy", sess.uid());
        auth.setPw(id, pw);
        st.save("TEACHERS", "LEAVE_BAL", "APPROVALS");
        hist.add(sess, "security", "Staff", "Added the new faculty " + J.s(t, "n") + " as " + id + " (approved by the director in " + J.s(ap, "id") + ") and set the login", null, Api.ip(req));
        Api.ok(res, views.withState(J.o("ok", true, "id", id), "data", sess, List.of("TEACHERS", "LEAVE_BAL", "APPROVALS")));
    }

    /* ---------------- v69: SMS phones ---------------- */
    @GetMapping("/api/admin/sms")
    public void smsStatus(@RequestAttribute("sess") Sess sess, HttpServletResponse res) { admin(sess); Api.ok(res, sms.status()); }

    @PostMapping("/api/admin/sms/account")
    public void smsAccount(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        admin(sess);
        ObjectNode b = Api.body(req, 4096), c = sms.cfg();
        String user = J.clip(J.s(b, "user").trim(), 120), pass = J.s(b, "pass"), url2 = J.s(b, "url").trim().isEmpty() ? J.s(c, "url") : J.s(b, "url").trim();
        if (user.isEmpty()) throw Api.err(400, "Enter the username the app shows.");
        if (!url2.matches("^https://[\\w.-]+(:\\d+)?(/[\\w./-]*)?$") && !url2.matches("^http://(localhost|127\\.0\\.0\\.1)(:\\d+)?(/[\\w./-]*)?$"))
            throw Api.err(400, "The server address must start with https://");
        c.put("user", user); if (!pass.isEmpty()) c.put("pass", pass); c.put("url", url2.replaceAll("/+$", ""));
        sms.setCfg(c);
        hist.add(sess, "security", "SMS", "Saved the SMS phones account (" + user + ")", null, Api.ip(req));
        Integer found = null; String why = "";
        try { found = sms.findPhones(); } catch (Exception e) { why = e.getMessage(); }
        ObjectNode o = J.o("ok", true, "why", why, "status", sms.status());
        if (found == null) o.putNull("found"); else o.put("found", found);
        Api.ok(res, o);
    }
    @PostMapping("/api/admin/sms/find")
    public void smsFind(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        admin(sess);
        try { int n = sms.findPhones(); hist.add(sess, "change", "SMS", "Found " + n + " SMS phones", null, Api.ip(req)); Api.ok(res, J.o("ok", true, "found", n, "status", sms.status())); }
        catch (Exception e) { throw Api.err(400, e.getMessage()); }
    }
    @PostMapping("/api/admin/sms/phones")
    public void smsPhones(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        admin(sess);
        ObjectNode b = Api.body(req, 16384), c = sms.cfg();
        Map<String, JsonNode> m = new HashMap<>();
        J.items(b.get("phones")).forEach(p -> m.put(J.s(p, "id"), p));
        Set<String> NUMS = new HashSet<>();
        J.items(c.get("nums")).forEach(x -> NUMS.add(J.s(x, "n")));
        ArrayNode phones = J.arr();
        for (JsonNode p : J.items(c.get("phones"))) {
            JsonNode x = m.get(J.s(p, "id"));
            if (x == null) { phones.add(p); continue; }
            ObjectNode q = (ObjectNode) p.deepCopy();
            q.put("num", NUMS.contains(J.s(x, "num")) ? J.s(x, "num") : "");
            q.put("name", J.clip(J.t(x, "name") ? J.s(x, "name") : J.s(p, "name"), 40));
            int sim = (int) J.n(x.get("sim")); q.put("sim", List.of(0, 1, 2).contains(sim) && J.n(x.get("sim")) == sim ? sim : 0);
            int lim = Migrations.parseIntJs(J.s(x, "limit")); q.put("limit", Math.max(1, Math.min(1000, lim == Integer.MIN_VALUE || lim == 0 ? 95 : lim)));
            q.put("on", J.t(x, "on"));
            phones.add(q);
        }
        if (phones.values().stream().filter(p -> J.t(p, "on")).count() > 20) throw Api.err(400, "Use at most 20 phones at a time.");
        List<String> u = phones.values().stream().filter(p -> J.t(p, "num")).map(p -> J.s(p, "num")).toList();
        if (new HashSet<>(u).size() != u.size()) throw Api.err(400, "Two phones have the same number. Each number's SIM is in one phone.");
        c.set("phones", phones); sms.setCfg(c);
        hist.add(sess, "change", "SMS", "Updated the SMS phones (" + phones.values().stream().filter(p -> J.t(p, "on")).count() + " on)", null, Api.ip(req));
        Api.ok(res, J.o("ok", true, "status", sms.status()));
    }
    @PostMapping("/api/admin/sms/settings")
    public void smsSettings(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        admin(sess);
        ObjectNode b = Api.body(req, 2048), c = sms.cfg();
        c.put("auto", J.t(b, "auto"));
        if (J.s(b, "sendAt").matches("^\\d{2}:\\d{2}$")) c.put("sendAt", J.s(b, "sendAt"));
        sms.setCfg(c);
        hist.add(sess, "change", "SMS", "Homework SMS " + (J.t(c, "auto") ? "every day at " + J.s(c, "sendAt") : "turned off"), null, Api.ip(req));
        Api.ok(res, J.o("ok", true, "status", sms.status()));
    }
    @PostMapping("/api/admin/sms/test")
    public void smsTest(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        admin(sess);
        ObjectNode b = Api.body(req, 2048);
        String to = Sms.norm(J.s(b, "to"));
        if (to == null) throw Api.err(400, "Enter a 10-digit mobile number.");
        if (!sms.ready()) throw Api.err(400, "Save the account and switch on at least one phone first.");
        sms.enqueue(List.of(J.o("to", to, "name", "Test", "text", "Test SMS from the Vidyaa Vikas school ERP. If you got this, the school's SMS phones work.")), "test", "admin");
        sms.pump();
        hist.add(sess, "change", "SMS", "Sent a test SMS to " + to, null, Api.ip(req));
        Api.ok(res, J.o("ok", true, "status", sms.status()));
    }
    @PostMapping("/api/admin/sms/numbers")
    public void smsNumbers(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        admin(sess);
        ObjectNode b = Api.body(req, 8192);
        int n = sms.setNums(b.get("nums"));
        hist.add(sess, "change", "SMS", "Saved " + n + " SMS sender numbers", null, Api.ip(req));
        Api.ok(res, J.o("ok", true, "n", n, "status", sms.status()));
    }
    @PostMapping("/api/admin/sms/retry")
    public void smsRetry(@RequestAttribute("sess") Sess sess, HttpServletResponse res) {
        admin(sess);
        int n = sms.retry(); sms.pumpSoon();
        Api.ok(res, J.o("ok", true, "n", n, "status", sms.status()));
    }
}
