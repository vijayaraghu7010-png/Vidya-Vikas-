package com.vidyaavikas.erp;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;

/**
 * One shared copy of the school's data when several copies of the server run at once (cloud hosting).
 * When a Redis database is connected (Upstash, free plan; env KV_REST_API_URL + KV_REST_API_TOKEN or
 * UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN), every copy
 *  - before answering a request, reads which records changed (one small call) and loads only those;
 *  - after a save, writes the changed records with one shared change number, in one atomic step, before replying.
 * Passwords and settings (keys typed by the admin) are shared the same way.
 * The school's own computer does not use this: it has one copy and keeps everything in its own database file.
 * Same keys as the Node version (vv:...), so both can share one store.
 */
@Component
public class Shared {
    private static volatile Shared ON;
    private static final String P = "vv:";
    private static final String SAVE = "local r=redis.call('INCR',KEYS[1]) for i=2,#KEYS do redis.call('SET',KEYS[i],ARGV[i-1]) redis.call('HSET',KEYS[1]..':revs',string.sub(KEYS[i]," + (P.length() + 3) + "),r) end return r";

    private final Store st;
    private final Auth auth;
    private final String url, token;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    private final Set<String> pending = new LinkedHashSet<>();
    private Map<String, String[]> pwDirty = new LinkedHashMap<>();
    private Map<String, String> metaDirty = new LinkedHashMap<>();
    private long lastPull = 0, pwRev = -1, metaRev = -1;
    private boolean ready = false;

    public Shared(Store st, Auth auth) {
        this.st = st; this.auth = auth;
        String u = Objects.requireNonNullElse(System.getenv("KV_REST_API_URL"), Objects.requireNonNullElse(System.getenv("UPSTASH_REDIS_REST_URL"), ""));
        url = u.replaceAll("/$", "");
        token = Objects.requireNonNullElse(System.getenv("KV_REST_API_TOKEN"), Objects.requireNonNullElse(System.getenv("UPSTASH_REDIS_REST_TOKEN"), ""));
        if (!url.isEmpty() && !token.isEmpty()) { st.shared = this; ON = this; System.out.println("Shared data store: on"); }
    }
    public boolean on() { return ON == this; }

    private List<JsonNode> pipe(List<List<String>> cmds) throws Exception {
        HttpRequest r = HttpRequest.newBuilder(URI.create(url + "/pipeline")).timeout(Duration.ofSeconds(8))
            .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(J.str(cmds))).build();
        HttpResponse<String> res = http.send(r, HttpResponse.BodyHandlers.ofString());
        if (res.statusCode() / 100 != 2) throw new Exception("shared store " + res.statusCode());
        List<JsonNode> out = new ArrayList<>();
        for (JsonNode x : J.parse(res.body()).values()) {
            if (J.t(x, "error")) throw new Exception("shared store: " + J.s(x, "error"));
            out.add(x.get("result"));
        }
        return out;
    }
    private static Map<String, String> hash(JsonNode a) {
        Map<String, String> o = new LinkedHashMap<>();
        if (a == null) return o;
        if (a.isArray()) { List<JsonNode> l = J.items(a); for (int i = 0; i + 1 < l.size(); i += 2) o.put(J.s(l.get(i)), J.s(l.get(i + 1))); }
        else if (a.isObject()) a.properties().forEach(e -> o.put(e.getKey(), J.s(e.getValue())));
        return o;
    }

    /** read what other copies changed (at most every 1.5 seconds); call with the records locked */
    public void pull() {
        if (!on()) return;
        try {
            if (dirty()) flush();
            if (System.currentTimeMillis() - lastPull < 1500 && ready) return;
            pullNow();
        } catch (Exception e) { System.err.println("[shared] " + e.getMessage()); }
        finally { lastPull = System.currentTimeMillis(); }
    }
    private void pullNow() throws Exception {
        List<JsonNode> r0 = pipe(List.of(List.of("HGETALL", P + "rev:revs"), List.of("GET", P + "pwrev"), List.of("GET", P + "metarev")));
        Map<String, String> R = hash(r0.get(0));
        if (R.isEmpty()) {
            /* the shared store is empty: this copy puts its data there first */
            List<JsonNode> ok = pipe(List.of(List.of("SET", P + "init", "1", "NX", "EX", "60")));
            if ("OK".equals(J.s(ok.get(0)))) {
                /* change numbers start from the time (milliseconds), above any number a copy used on its own */
                pipe(List.of(List.of("SET", P + "rev", String.valueOf(Math.max(System.currentTimeMillis(), st.revno)))));
                synchronized (this) { pending.addAll(st.mem.keySet()); }
                st.db.query("SELECT uid,salt,hash,changed FROM passwords", rs -> { markPw(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4)); });
                flush();
            }
            ready = true; return;
        }
        List<String> need = new ArrayList<>();
        synchronized (this) { for (var e : R.entrySet()) if (!Objects.equals(Long.parseLong(e.getValue()), st.rev.get(e.getKey())) && !pending.contains(e.getKey())) need.add(e.getKey()); }
        if (!need.isEmpty()) {
            List<String> cmd = new ArrayList<>(List.of("MGET"));
            need.forEach(n -> cmd.add(P + "c:" + n));
            JsonNode vals = pipe(List.of(cmd)).get(0);
            for (int i = 0; i < need.size(); i++) {
                JsonNode v = vals.get(i);
                if (J.none(v)) continue;
                String n = need.get(i), json = v.stringValue();
                try {
                    long r = Long.parseLong(R.get(n));
                    st.mem.put(n, J.parse(json)); st.rev.put(n, r); st.rules.set(n, json);
                    st.db.update("INSERT INTO store(name,json,rev) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET json=excluded.json,rev=excluded.rev", n, json, r);
                } catch (Exception ignored) {}
            }
        }
        long top = st.revno;
        for (String v : R.values()) top = Math.max(top, Long.parseLong(v));
        st.revno = top;
        JsonNode pr = r0.get(1), mr = r0.get(2);
        if (!J.none(pr) && (long) J.n(pr) != pwRev) {
            for (var e : hash(pipe(List.of(List.of("HGETALL", P + "pw"))).get(0)).entrySet()) {
                try { JsonNode x = J.parse(e.getValue()); auth.putPw(e.getKey(), J.s(x, "salt"), J.s(x, "hash"), J.s(x, "changed")); } catch (Exception ignored) {}
            }
            pwRev = (long) J.n(pr);
        }
        if (!J.none(mr) && (long) J.n(mr) != metaRev) {
            for (var e : hash(pipe(List.of(List.of("HGETALL", P + "meta"))).get(0)).entrySet()) st.setMeta(e.getKey(), e.getValue());
            metaRev = (long) J.n(mr);
        }
        ready = true;
    }
    private synchronized boolean dirty() { return !pending.isEmpty() || !pwDirty.isEmpty() || !metaDirty.isEmpty(); }

    public synchronized void flush() throws Exception {
        List<List<String>> cmds = new ArrayList<>();
        List<String> names = null;
        if (!pending.isEmpty()) {
            names = new ArrayList<>(pending); pending.clear();
            List<String> c = new ArrayList<>(List.of("EVAL", SAVE, String.valueOf(names.size() + 1), P + "rev"));
            names.forEach(n -> c.add(P + "c:" + n));
            names.forEach(n -> c.add(J.str(st.mem.get(n))));
            cmds.add(c);
        }
        int pi = -1, mi = -1;
        if (!pwDirty.isEmpty()) {
            List<String> c = new ArrayList<>(List.of("HSET", P + "pw"));
            pwDirty.forEach((u, v) -> { c.add(u); c.add(J.str(J.o("salt", v[0], "hash", v[1], "changed", v[2]))); });
            pwDirty = new LinkedHashMap<>();
            cmds.add(c); cmds.add(List.of("INCR", P + "pwrev")); pi = cmds.size() - 1;
        }
        if (!metaDirty.isEmpty()) {
            List<String> c = new ArrayList<>(List.of("HSET", P + "meta"));
            metaDirty.forEach((k, v) -> { c.add(k); c.add(v); });
            metaDirty = new LinkedHashMap<>();
            cmds.add(c); cmds.add(List.of("INCR", P + "metarev")); mi = cmds.size() - 1;
        }
        if (cmds.isEmpty()) return;
        List<JsonNode> out = pipe(cmds);
        if (names != null) { long r = (long) J.n(out.get(0)); names.forEach(n -> st.rev.put(n, r)); st.revno = Math.max(st.revno, r); }
        /* only once this copy has read the shared passwords and settings: a fresh copy that writes first must
           still load everything the other copies saved (before, it skipped the load and lost phones, keys and logs) */
        if (pi >= 0 && pwRev >= 0) pwRev = (long) J.n(out.get(pi));
        if (mi >= 0 && metaRev >= 0) metaRev = (long) J.n(out.get(mi));
    }

    public synchronized void mark(Collection<String> names) { pending.addAll(names); }
    public synchronized void markPw(String uid, String salt, String hash, String changed) { pwDirty.put(uid, new String[]{salt, hash, changed}); }
    public synchronized void markMeta(String k, String v) { metaDirty.put(k, v); }

    /** hold the reply until the save is in the shared store (a cloud copy may be paused right after replying) */
    public static void flushBeforeReply() {
        Shared s = ON;
        if (s == null || !s.dirty()) return;
        try { s.flush(); } catch (Exception e) { System.err.println("[shared] " + e.getMessage()); }
    }
    @SuppressWarnings("unused") private static ArrayNode unused() { return null; }
}
