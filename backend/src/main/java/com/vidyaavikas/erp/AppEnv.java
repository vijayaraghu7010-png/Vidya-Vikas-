package com.vidyaavikas.erp;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;

/** Where things are, and how the server was started (port, data folder, Wi-Fi). */
public final class AppEnv {
    private AppEnv() {}

    /** the project folder: the one with public/index.html and server/rules.js */
    public static Path ROOT;
    public static Path PUB;
    public static Path SERVER;
    public static Path DATA;
    public static int PORT;
    public static boolean LAN;
    public static boolean RESET;
    /** several copies of the server at once (cloud hosting): logins carry a signed copy, data is shared through Redis */
    public static boolean MULTI;

    static void init(String[] args) {
        String root = null, data = null, port = null;
        for (String a : args) {
            if (a.startsWith("--root=")) root = a.substring(7);
            else if (a.startsWith("--data=")) data = a.substring(7);
            else if (a.startsWith("--port=")) port = a.substring(7);
            else if (a.equals("--lan")) LAN = true;
            else if (a.equals("--reset")) RESET = true;
        }
        if (root == null) root = System.getenv("VV_ROOT");
        ROOT = root != null ? Path.of(root).toAbsolutePath().normalize() : findRoot();
        PUB = ROOT.resolve("public");
        SERVER = ROOT.resolve("server");
        if (data == null) data = System.getenv("VV_DATA");
        DATA = data != null && !data.isBlank() ? Path.of(data).toAbsolutePath().normalize() : ROOT.resolve("data");
        String envPort = System.getenv("PORT");
        PORT = Integer.parseInt(envPort != null ? envPort : port != null ? port : "8090");
        MULTI = System.getenv("VERCEL") != null || System.getenv("VV_MULTI") != null;
        try { Files.createDirectories(DATA); } catch (Exception e) { throw new IllegalStateException("Can't make the data folder " + DATA, e); }
    }

    /** from the folder the server was started in, or the jar's folder, upwards */
    private static Path findRoot() {
        for (Path start : new Path[]{Path.of("").toAbsolutePath(), jarDir()}) {
            for (Path p = start; p != null; p = p.getParent())
                if (Files.exists(p.resolve("public/index.html")) && Files.exists(p.resolve("server/rules.js"))) return p;
        }
        throw new IllegalStateException("Can't find the ERP folder (public/index.html). Start the server from the ERP folder or pass --root=FOLDER.");
    }

    private static Path jarDir() {
        try { return Path.of(AppEnv.class.getProtectionDomain().getCodeSource().getLocation().toURI()).toAbsolutePath(); }
        catch (Exception e) { return Path.of("").toAbsolutePath(); }
    }

    static Map<String, Object> springProps() {
        Map<String, Object> p = new HashMap<>();
        p.put("server.port", PORT);
        p.put("server.address", LAN ? "0.0.0.0" : (System.getenv("PORT") != null ? "0.0.0.0" : "127.0.0.1"));
        p.put("spring.main.banner-mode", "off");
        p.put("spring.web.resources.add-mappings", "false");
        p.put("server.error.whitelabel.enabled", "false");
        p.put("server.tomcat.max-swallow-size", "-1");
        p.put("server.tomcat.max-http-form-post-size", "-1");
        p.put("server.servlet.encoding.force", "false");
        p.put("logging.level.root", "WARN");
        p.put("logging.level.com.vidyaavikas", "INFO");
        return p;
    }
}
