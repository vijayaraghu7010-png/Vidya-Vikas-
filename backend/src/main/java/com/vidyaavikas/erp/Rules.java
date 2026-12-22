package com.vidyaavikas.erp;

import org.graalvm.polyglot.Context;
import org.graalvm.polyglot.Source;
import org.graalvm.polyglot.Value;
import org.graalvm.polyglot.proxy.ProxyExecutable;
import org.springframework.stereotype.Component;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;

/**
 * The permission rules (server/rules.js) and the sync engine (public/js/store.js), run inside this server on GraalJS
 * through server/bridge.js. The rules are shared with the browser, so they are not rewritten in Java.
 * One JavaScript engine, used by one request at a time (every method is synchronized).
 */
@Component
public class Rules {
    private final Context ctx;
    private final Value api;

    public Rules() {
        ctx = Context.newBuilder("js").option("engine.WarnInterpreterOnly", "false").build();
        try { api = load(ctx, AppEnv.SERVER.resolve("bridge.js")); }
        catch (Exception e) { throw new IllegalStateException("Couldn't load the rules (server/bridge.js): " + e.getMessage(), e); }
    }

    /** a very small require(): enough for bridge.js, rules.js, store.js and payroll.js */
    static Value load(Context c, Path main) throws Exception {
        Map<Path, Value> cache = new HashMap<>();
        return req(c, main.toAbsolutePath().normalize(), cache);
    }
    private static Value req(Context c, Path file, Map<Path, Value> cache) throws Exception {
        if (cache.containsKey(file)) return cache.get(file).getMember("exports");
        Value module = c.eval("js", "({exports:{}})");
        cache.put(file, module);
        String code = Files.readString(file);
        Value fn = c.eval(Source.newBuilder("js", "(function(module,exports,require){" + code + "\n})", file.getFileName().toString()).build());
        Path dir = file.getParent();
        ProxyExecutable require = args -> {
            try { return req(c, dir.resolve(args[0].asString()).normalize(), cache); }
            catch (Exception e) { throw new RuntimeException(e); }
        };
        fn.execute(module, module.getMember("exports"), require);
        return module.getMember("exports");
    }

    private Value f(String name) { return api.getMember(name); }

    public synchronized void set(String name, String json) { f("set").execute(name, json); }
    public synchronized String get(String name) { return f("get").execute(name).asString(); }
    public synchronized String state(Collection<String> names, String sess) { return f("state").execute(J.str(names), sess).asString(); }
    public synchronized String tokens(String sess) { return f("tokens").execute(sess).asString(); }
    public synchronized String apply(String name, String ops) { return f("apply").execute(name, ops).asString(); }
    public synchronized void begin() { f("begin").execute(); }
    public synchronized String check(String name, String ops, String sess, String tokens) { return f("check").execute(name, ops, sess, tokens).asString(); }
    public synchronized String commit(String sess, String tokens, String nowText) { return f("commit").execute(sess, tokens, nowText).asString(); }
    public synchronized boolean needsDirector(String ap) { return f("needsDirector").execute(ap).asBoolean(); }
    public synchronized boolean winForFamily(String id) { return f("winForFamily").execute(id).asBoolean(); }
    public synchronized boolean feedbackSeen(String id, String sess) { return f("feedbackSeen").execute(id, sess).asBoolean(); }

    /* ---------- the first data: the demo-data scripts, run once in their own engine ---------- */
    private static String seedCode(String tail) throws Exception {
        StringBuilder sb = new StringBuilder();
        for (String f : new String[]{"data.js", "data2.js", "store.js"}) sb.append(Files.readString(AppEnv.PUB.resolve("js").resolve(f))).append("\n;\n");
        return sb.append(tail).toString();
    }
    /** every record the demo-data scripts make, as JSON {name: value} */
    public static String seedDump() throws Exception {
        try (Context c = Context.newBuilder("js").option("engine.WarnInterpreterOnly", "false").build()) {
            return c.eval(Source.newBuilder("js", seedCode("JSON.stringify(storeDump())"), "seed.js").build()).asString();
        }
    }
    /** the names of every record the current version keeps */
    public static String storeNames() throws Exception {
        try (Context c = Context.newBuilder("js").option("engine.WarnInterpreterOnly", "false").build()) {
            return c.eval(Source.newBuilder("js", seedCode("JSON.stringify(STORE_NAMES)"), "seed.js").build()).asString();
        }
    }
}
