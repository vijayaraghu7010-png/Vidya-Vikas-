package com.vidyaavikas.erp;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.locks.ReentrantLock;

/**
 * The school's records. The whole store is small (under a few MB), so it is kept in memory (mem) and in the
 * SQLite table store(name,json,rev). Every save gets a new change number (revno), so browsers fetch only what changed.
 * Every save also goes to the rules engine, so the rules always see the same data.
 */
@Component
public class Store {
    public final JdbcTemplate db;
    public final TransactionTemplate tx;
    public final Rules rules;
    /** one request at a time changes the records (the Node server worked the same way) */
    public final ReentrantLock lock = new ReentrantLock(true);
    public final Map<String, JsonNode> mem = new LinkedHashMap<>();
    public final Map<String, Long> rev = new HashMap<>();
    public volatile long revno = 0;
    /** set when the shared store (several server copies) is on */
    public volatile Shared shared;

    public Store(JdbcTemplate db, TransactionTemplate tx, Rules rules) throws Exception {
        this.db = db; this.tx = tx; this.rules = rules;
        load();
    }

    /* ---------------- settings table (meta) ---------------- */
    public String meta(String k) {
        List<String> r = db.queryForList("SELECT v FROM meta WHERE k=?", String.class, k);
        return r.isEmpty() ? null : r.get(0);
    }
    public void setMeta(String k, String v) {
        db.update("INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, v);
    }
    /** a setting that other server copies should also get (keys typed in by the admin) */
    public void setSharedMeta(String k, String v) { setMeta(k, v); Shared s = shared; if (s != null) s.markMeta(k, v); }

    private void put(String name, String json, long r) {
        db.update("INSERT INTO store(name,json,rev) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET json=excluded.json,rev=excluded.rev", name, json, r);
    }

    /* ---------------- load, and the first data ---------------- */
    private void load() throws Exception {
        Integer n = db.queryForObject("SELECT COUNT(*) FROM store", Integer.class);
        if (n == null || n == 0) seed();
        db.query("SELECT name,json,rev FROM store", rs -> {
            String name = rs.getString(1), json = rs.getString(2);
            mem.put(name, J.parse(json)); rev.put(name, rs.getLong(3)); rules.set(name, json);
        });
        String r = meta("rev");
        revno = r == null ? 1 : Long.parseLong(r);
        /* records added by later versions of data2.js are created on start */
        JsonNode names = J.parse(Rules.storeNames());
        List<String> missing = new ArrayList<>();
        for (JsonNode x : names.values()) if (!mem.containsKey(x.stringValue())) missing.add(x.stringValue());
        if (!missing.isEmpty()) {
            JsonNode dump = J.parse(Rules.seedDump());
            for (String m : missing) {
                JsonNode v = dump.get(m);
                String json = J.str(v);
                mem.put(m, v); rev.put(m, ++revno); put(m, json, revno); rules.set(m, json);
            }
            setMeta("rev", String.valueOf(revno));
            System.out.println("Added new records: " + String.join(", ", missing));
        }
    }
    private void seed() throws Exception {
        JsonNode dump = J.parse(Rules.seedDump());
        tx.executeWithoutResult(s -> {
            for (Map.Entry<String, JsonNode> e : dump.properties()) put(e.getKey(), J.str(e.getValue()), 1);
            setMeta("rev", "1");
            setMeta("seeded", J.iso());
        });
        System.out.println("Created the first data (" + dump.size() + " records).");
    }

    /* ---------------- save ---------------- */
    /** save these records (they were changed in mem): to the file, the rules engine and the other server copies */
    public void save(Collection<String> names) { save(names, true); }
    public void save(String... names) { save(Arrays.asList(names), true); }
    /** toRules=false when the rules engine already holds the new value (a sync) */
    public void save(Collection<String> names, boolean toRules) {
        Shared s = shared;
        if (s != null) s.mark(names);
        Map<String, String> json = new LinkedHashMap<>();
        for (String n : names) json.put(n, J.str(mem.get(n)));
        tx.executeWithoutResult(st -> {
            long r = ++revno;
            json.forEach((n, j) -> { rev.put(n, r); put(n, j, r); });
            setMeta("rev", String.valueOf(r));
        });
        if (toRules) json.forEach(rules::set);
    }

    /* ---------------- easy access ---------------- */
    public JsonNode get(String name) { return mem.get(name); }
    public ObjectNode obj(String name) { JsonNode x = mem.get(name); return x instanceof ObjectNode o ? o : null; }
    public tools.jackson.databind.node.ArrayNode arr(String name) {
        JsonNode x = mem.get(name);
        return x instanceof tools.jackson.databind.node.ArrayNode a ? a : null;
    }
    public List<JsonNode> list(String name) { return J.items(mem.get(name)); }
    public ObjectNode sys() { ObjectNode s = obj("SYS"); return s != null ? s : J.obj(); }
    /** the next number from SEQ (e.g. GEN for emails): returns the new value */
    public long nextSeq(String key, long start) {
        ObjectNode seq = obj("SEQ");
        long v = (long) J.n(seq.get(key), start) + 1;
        seq.put(key, v);
        return v;
    }

    /** run with the records locked (for requests that wait on the network outside the lock) */
    public <T> T locked(java.util.function.Supplier<T> f) {
        lock.lock();
        try { return f.get(); } finally { lock.unlock(); }
    }
    public void locked(Runnable f) { lock.lock(); try { f.run(); } finally { lock.unlock(); } }
}
