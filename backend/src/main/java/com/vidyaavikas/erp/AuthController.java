package com.vidyaavikas.erp;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.*;

/** Logging in and out, passwords, the data for a login (state and changes) and History. */
@RestController
public class AuthController {
    private final Store st;
    private final Auth auth;
    private final History hist;
    private final Views views;
    public AuthController(Store st, Auth auth, History hist, Views views) { this.st = st; this.auth = auth; this.hist = hist; this.views = views; }

    @PostMapping("/api/login")
    public void login(HttpServletRequest req, HttpServletResponse res) {
        String ip = Api.ip(req);
        ObjectNode b = Api.body(req, 4096);
        /* wrong tries are counted per address AND login name: behind a proxy many people share one address */
        String failKey = ip + "|" + J.s(b, "tab") + ":" + J.clip(J.s(b, "user").trim().toLowerCase(), 40);
        if (auth.tooMany(failKey)) throw Api.err(429, "Too many wrong tries. Wait 10 minutes and try again.");
        Auth.Found u = auth.findUser(J.s(b, "tab"), J.s(b, "user"));
        String pw = J.s(b, "password");
        if (u != null && u.noPortal()) throw Api.err(403, "This portal has been removed. Ask the admin.");
        boolean ok = false, parent = false;
        if (u != null) {
            if (u.kind().equals("family")) {
                if (auth.checkPw(u.uid() + ":parent", "parent", pw)) { ok = true; parent = true; }
                else if (auth.checkPw(u.uid() + ":student", "student", pw)) ok = true;
            } else ok = auth.checkPw(u.uid(), u.kind(), pw);
        }
        String lockKey = u == null ? "" : u.kind().equals("family") ? u.uid() + (parent ? ":parent" : ":student") : u.uid();
        ObjectNode S = st.sys();
        String who = J.clip(J.s(b, "user").isEmpty() ? "?" : J.s(b, "user"), 40);
        if (ok && J.t(S, "maint") && !Auth.maintOk(u.role(), u.okey()))
            throw Api.err(503, J.t(S, "maintMsg") ? J.s(S, "maintMsg") : "The ERP is closed for maintenance for a short while. Please try again later.");
        if (ok && u.kind().equals("family") && isFalse(S.get(parent ? "parentLogin" : "studentLogin")))
            throw Api.err(403, (parent ? "Parent" : "Student") + " logins are switched off by the school for now.");
        if (ok && auth.locks.contains(lockKey)) {
            hist.add(null, "blocked", "Login", "Login refused: account is locked (" + lockKey + ")", null, ip, who);
            throw Api.err(403, "This login is locked. Ask the school office.");
        }
        if (!ok) {
            auth.failed(failKey);
            hist.add(null, "failed", "Login", "Wrong ID or password for " + J.clip(J.s(b, "user"), 40) + " (" + J.s(b, "tab") + " tab)", null, ip, who);
            throw Api.err(401, "wrong");
        }
        auth.clearFails(failKey);
        long t = System.currentTimeMillis();
        Sess sess = auth.newSession(u, parent);
        hist.add(sess, "login", "Login", "Logged in", null, ip);
        res.setHeader("Set-Cookie", "vv_sid=" + auth.cookieValue(sess, t) + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" + Auth.IDLE / 1000 + (AppEnv.MULTI ? "; Secure" : ""));
        Api.ok(res, J.o("me", auth.whoAmI(sess)));
    }
    static boolean isFalse(JsonNode x) { return x != null && x.isBoolean() && !x.booleanValue(); }

    @PostMapping("/api/logout")
    public void logout(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        hist.add(sess, "login", "Login", "Logged out", null, Api.ip(req));
        auth.drop(sess.token());
        res.setHeader("Set-Cookie", "vv_sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
        Api.ok(res, J.o("ok", true));
    }

    @GetMapping("/api/me")
    public void me(@RequestAttribute("sess") Sess sess, HttpServletResponse res) { Api.ok(res, J.o("me", auth.whoAmI(sess))); }

    @GetMapping("/api/state")
    public void state(@RequestAttribute("sess") Sess sess, HttpServletResponse res) {
        ObjectNode o = J.o("rev", st.revno);
        views.withState(o, "data", sess, new ArrayList<>(st.mem.keySet()));
        o.set("extra", views.extrasFor(sess));
        o.set("me", auth.whoAmI(sess));
        Api.ok(res, o);
    }

    @GetMapping("/api/changes")
    public void changes(@RequestAttribute("sess") Sess sess, @RequestParam(name = "since", required = false) String since, HttpServletResponse res) {
        double s = J.n(J.M.getNodeFactory().stringNode(since == null ? "0" : since));
        long sn = Double.isNaN(s) ? 0 : (long) s;
        List<String> names = new ArrayList<>();
        st.rev.forEach((n, r) -> { if (r > sn) names.add(n); });
        ObjectNode o = J.o("rev", st.revno);
        views.withState(o, "data", sess, names);
        if (names.contains("MARKS") || names.contains("STUDENTS")) o.set("extra", views.extrasFor(sess));
        Api.ok(res, o);
    }

    @PostMapping("/api/password")
    public void password(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        ObjectNode b = Api.body(req, 4096);
        String nw = J.s(b, "next");
        String kind = sess.family() ? (sess.parent() ? "parent" : "student") : sess.role();
        if (!auth.checkPw(sess.key(), kind, J.s(b, "current"))) throw Api.err(400, "Your current password is not right.");
        if (nw.length() < 8) throw Api.err(400, "Use at least 8 characters for the new password.");
        auth.setPw(sess.key(), nw);
        hist.add(sess, "login", "Password", "Changed own password", null, Api.ip(req));
        Api.ok(res, J.o("ok", true));
    }

    @GetMapping("/api/history")
    public void history(@RequestAttribute("sess") Sess sess, @RequestParam(name = "before", required = false) String before,
                        @RequestParam(name = "limit", required = false) String limit, HttpServletResponse res) {
        if (!sess.is("director") && !"admin".equals(sess.okey())) throw Api.err(403, "History is for the director's and admin's logins.");
        double bf = J.n(J.M.getNodeFactory().stringNode(before == null ? "0" : before));
        long b = Double.isNaN(bf) || bf == 0 ? Long.MAX_VALUE : (long) bf;
        double lm = J.n(J.M.getNodeFactory().stringNode(limit == null ? "800" : limit));
        int l = (int) Math.min(2000, Math.max(1, Double.isNaN(lm) || lm == 0 ? 800 : lm));
        ArrayNode rows = J.arr();
        st.db.query("SELECT * FROM history WHERE id<? ORDER BY id DESC LIMIT ?", rs -> {
            String d = rs.getString("detail");
            ObjectNode o = J.o("id", rs.getLong("id"), "at", rs.getLong("at"), "uid", rs.getString("uid"), "name", rs.getString("name"), "role", rs.getString("role"),
                "kind", rs.getString("kind"), "area", rs.getString("area"), "text", rs.getString("text"));
            JsonNode det = null;
            if (d != null && !d.isEmpty()) try { det = J.parse(d); } catch (Exception ignored) {}
            if (det == null) o.putNull("detail"); else o.set("detail", det);
            o.put("ip", rs.getString("ip"));
            rows.add(o);
        }, b, l + 1);
        boolean more = rows.size() > l;
        if (more) rows.remove(rows.size() - 1);
        Api.ok(res, J.o("rows", rows, "more", more));
    }
}
