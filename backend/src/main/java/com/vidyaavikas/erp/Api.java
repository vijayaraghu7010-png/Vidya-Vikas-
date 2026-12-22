package com.vidyaavikas.erp;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** Replies and request bodies, the same as the Node server's json() and body() helpers. */
public final class Api {
    private Api() {}

    public static final String CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

    /** an answer with an error code and a message for the page */
    public static class HttpError extends RuntimeException {
        public final int code;
        public final ObjectNode body;
        public HttpError(int code, String msg) { super(msg); this.code = code; this.body = J.o("error", msg); }
        public HttpError(int code, ObjectNode body) { super(J.s(body, "error")); this.code = code; this.body = body; }
    }
    public static HttpError err(int code, String msg) { return new HttpError(code, msg); }

    public static void headers(HttpServletResponse res) {
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Referrer-Policy", "same-origin");
        res.setHeader("X-Frame-Options", "DENY");
        res.setHeader("Content-Security-Policy", CSP);
        res.setHeader("Cache-Control", "no-store");
    }

    /** a JSON reply (waits for the shared store first, so other server copies have the save before the page does) */
    public static void json(HttpServletResponse res, int code, JsonNode body) { raw(res, code, J.str(body)); }
    public static void ok(HttpServletResponse res, JsonNode body) { json(res, 200, body); }
    public static void raw(HttpServletResponse res, int code, String json) {
        Shared.flushBeforeReply();
        byte[] b = json.getBytes(StandardCharsets.UTF_8);
        res.setStatus(code);
        res.setContentType("application/json; charset=utf-8");
        res.setContentLength(b.length);
        try { res.getOutputStream().write(b); } catch (IOException e) { throw new RuntimeException(e); }
    }
    /** bytes, e.g. a file or a photo */
    public static void bytes(HttpServletResponse res, int code, String type, byte[] b) {
        Shared.flushBeforeReply();
        res.setStatus(code);
        res.setContentType(type);
        res.setContentLength(b.length);
        try { res.getOutputStream().write(b); } catch (IOException e) { throw new RuntimeException(e); }
    }

    /** the request's JSON body, up to limit bytes (413 when larger, 400 when it is not JSON) */
    public static ObjectNode body(HttpServletRequest req, long limit) {
        try (InputStream in = req.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[65536];
            long n = 0;
            for (int r; (r = in.read(buf)) > 0; ) {
                n += r;
                if (n > limit) throw new HttpError(413, "That is too large.");
                out.write(buf, 0, r);
            }
            if (n == 0) return J.obj();
            JsonNode j;
            try { j = J.parse(out.toString(StandardCharsets.UTF_8)); } catch (Exception e) { throw new HttpError(400, "Bad request."); }
            return j instanceof ObjectNode o ? o : J.obj();
        } catch (IOException e) { throw new HttpError(400, "Bad request."); }
    }

    /** the visitor's address; in the cloud (behind Render's proxy) the last X-Forwarded-For entry, which the proxy itself adds and a browser can't fake */
    public static String ip(HttpServletRequest req) {
        if (AppEnv.MULTI) {
            String f = req.getHeader("x-forwarded-for");
            if (f != null && !f.isBlank()) { String[] p = f.split(","); String last = p[p.length - 1].trim(); if (!last.isEmpty()) return J.clip(last, 64); }
        }
        String a = req.getRemoteAddr(); return a == null ? "?" : a;
    }
}
