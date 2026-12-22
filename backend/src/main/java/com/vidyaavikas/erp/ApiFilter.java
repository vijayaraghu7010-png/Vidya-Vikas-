package com.vidyaavikas.erp;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

/**
 * Every /api/ request: the request header check, the login check (the session cookie), and the lock on the records.
 * One request at a time reads and changes the records, as on the Node server. Requests that wait on the network
 * (writing a paper, sending email, the SMS server) let go of the lock and take it only while they touch the records.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class ApiFilter extends OncePerRequestFilter {
    static final Set<String> SLOW = Set.of("POST /api/ai/qpaper", "POST /api/admin/writers", "POST /api/mail/test", "POST /api/admin/welcome",
        "POST /api/admin/sms/account", "POST /api/admin/sms/find", "POST /api/admin/sms/test", "POST /api/grammar", "POST /api/feedback/tamil");

    private final Store st;
    private final Auth auth;
    private final Shared shared;
    public ApiFilter(Store st, Auth auth, Shared shared) { this.st = st; this.auth = auth; this.shared = shared; }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) { return !req.getRequestURI().startsWith("/api/"); }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        String route = req.getMethod() + " " + req.getRequestURI();
        if (req.getMethod().equals("POST") && !"vv".equals(req.getHeader("x-requested-with"))) { Api.json(res, 403, J.o("error", "Missing request header.")); return; }
        boolean held = true;
        st.lock.lock();
        try {
            shared.pull();
            /* open to everyone: is the ERP closed for maintenance? (the login page shows only the maintenance screen then) */
            if (route.equals("GET /api/status")) {
                var S = st.sys();
                Api.json(res, 200, J.o("maint", J.t(S, "maint"), "msg", J.s(S, "maintMsg")));
                return;
            }
            if (!route.equals("POST /api/login")) {
                Sess sess = auth.sessionOf(req);
                if (sess == null && route.equals("GET /api/me")) { Api.json(res, 200, J.o("me", J.M.nullNode())); return; }
                if (sess == null) { Api.json(res, 401, J.o("error", "Please log in again.")); return; }
                /* a tab that belongs to a different login than the one this browser now holds (logged in again in another tab) */
                String want = req.getHeader("x-vv-who");
                if (want != null && !want.isEmpty()) {
                    String have = sess.is("director") ? "director" : sess.role() + ":" + sess.uid() + (sess.family() && sess.parent() ? ":p" : "");
                    if (!want.equals(have)) { Api.json(res, 409, J.o("error", "This browser is now signed in as someone else.", "otherLogin", J.s(auth.whoAmI(sess), "name"))); return; }
                }
                req.setAttribute("sess", sess);
            }
            if (SLOW.contains(route)) { st.lock.unlock(); held = false; }
            chain.doFilter(req, res);
        } catch (ServletException e) {
            Throwable c = e.getCause() != null ? e.getCause() : e;
            if (!res.isCommitted()) Advice.write(res, c);
        } finally {
            if (held) st.lock.unlock();
        }
    }
}
