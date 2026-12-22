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
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

/** The pages (public/): every request that is not /api/. The same headers and paths as the Node server. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class StaticFilter extends OncePerRequestFilter {
    private static final Map<String, String> TYPES = Map.ofEntries(
        Map.entry(".html", "text/html; charset=utf-8"), Map.entry(".js", "text/javascript; charset=utf-8"),
        Map.entry(".css", "text/css; charset=utf-8"), Map.entry(".png", "image/png"), Map.entry(".webp", "image/webp"),
        Map.entry(".jpg", "image/jpeg"), Map.entry(".svg", "image/svg+xml"), Map.entry(".ico", "image/x-icon"),
        Map.entry(".json", "application/json"), Map.entry(".apk", "application/vnd.android.package-archive"), Map.entry(".webmanifest", "application/manifest+json"),
        Map.entry(".mjs", "text/javascript; charset=utf-8"));

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        String uri = req.getRequestURI();
        Api.headers(res);
        if (uri.startsWith("/api/")) { chain.doFilter(req, res); return; }
        String m = req.getMethod();
        if (!m.equals("GET") && !m.equals("HEAD")) { res.setStatus(405); return; }
        String p;
        try { p = URLDecoder.decode(uri.replace("+", "%2B"), StandardCharsets.UTF_8); } catch (Exception e) { res.setStatus(400); return; }
        if (p.equals("/examcell/") || p.equals("/admin/")) { res.setStatus(302); res.setHeader("Location", p.substring(0, p.length() - 1)); return; }
        if (p.equals("/") || p.equals("/examcell") || p.equals("/admin")) p = "/index.html";
        Path pub = AppEnv.PUB, file = pub.resolve("." + p).normalize();
        if (!file.startsWith(pub) || file.equals(pub)) { res.setStatus(403); return; }
        if (!Files.isRegularFile(file)) {
            res.setStatus(404); res.setContentType("text/plain");
            res.getOutputStream().write("Not found".getBytes(StandardCharsets.UTF_8)); return;
        }
        String name = file.getFileName().toString().toLowerCase();
        int dot = name.lastIndexOf('.');
        res.setStatus(200);
        res.setContentType(TYPES.getOrDefault(dot >= 0 ? name.substring(dot) : "", "application/octet-stream"));
        res.setContentLengthLong(Files.size(file));
        res.setHeader("Cache-Control", "no-cache");
        if (m.equals("HEAD")) return;
        Files.copy(file, res.getOutputStream());
    }
}
