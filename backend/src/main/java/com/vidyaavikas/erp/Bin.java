package com.vidyaavikas.erp;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

import java.util.*;

/** Deleted items: anything removed from a record is kept for SYS.binDays days (30 by default), so the admin can put it back. */
@Component
public class Bin {
    static final Set<String> NO_BIN = Set.of("SEQ", "READ_BY", "CERT_SEQ", "AUDIT", "MSG_LOG", "EMAILS", "SATT", "TODAY_REG", "TODAY_REG_AN", "STAFF_TODAY", "SUBS", "SYS", "CONSENT", "HOMEWORK_DONE");
    private final Store st;
    private final Auth auth;
    public Bin(Store st, Auth auth) { this.st = st; this.auth = auth; }

    static String labelOf(JsonNode x, String k) {
        if (x != null && x.isObject()) {
            String nm = "";
            for (String f : new String[]{"name", "n", "title", "subject", "sub", "note", "text"}) if (J.t(x, f)) { nm = J.s(x, f); break; }
            String id = "";
            for (String f : new String[]{"id", "rc", "acc"}) if (J.t(x, f)) { id = J.s(x, f); break; }
            String s = String.join(" · ", List.of(id, nm).stream().filter(v -> !v.isEmpty()).toList());
            if (s.isEmpty()) s = k != null && !k.isEmpty() ? k : "item";
            return J.clip(s, 160);
        }
        return (k != null ? k + ": " : "") + J.clip(J.str(x), 120);
    }
    private static String key(JsonNode x) {
        if (x == null || !x.isObject()) return null;
        if (!J.none(x.get("id"))) return "id:" + J.s(x, "id");
        if (!J.none(x.get("rc"))) return "rc:" + J.s(x, "rc");
        if (!J.none(x.get("acc"))) return "acc:" + J.s(x, "acc");
        return null;
    }

    /** keep what was removed between a (before) and b (after) */
    public void toBin(Sess sess, String name, JsonNode a, JsonNode b) {
        if (NO_BIN.contains(name) || J.none(a)) return;
        long t = System.currentTimeMillis();
        String who = sess != null ? J.s(auth.whoAmI(sess), "name") : "server", uid = sess != null ? sess.uid() : "";
        java.util.function.BiConsumer<String, JsonNode> put = (k, x) -> {
            try { st.db.update("INSERT INTO bin(at,coll,k,label,item,uid,name) VALUES(?,?,?,?,?,?,?)", t, name, k, labelOf(x, k), J.str(x), uid, who); }
            catch (Exception ignored) {}
        };
        if (a.isArray() && b != null && b.isArray()) {
            List<JsonNode> A = J.items(a), B = J.items(b);
            boolean keyed = A.stream().anyMatch(x -> key(x) != null);
            if (keyed) {
                Set<String> have = new HashSet<>();
                B.forEach(x -> have.add(key(x)));
                A.forEach(x -> { String k = key(x); if (k != null && !have.contains(k)) put.accept(null, x); });
                return;
            }
            if (B.size() >= A.size()) return;
            Map<String, Integer> left = new HashMap<>();
            B.forEach(x -> left.merge(J.str(x), 1, Integer::sum));
            int n = A.size() - B.size();
            for (JsonNode x : A) {
                if (n == 0) break;
                String j = J.str(x);
                Integer c = left.get(j);
                if (c != null && c > 0) { left.put(j, c - 1); continue; }
                put.accept(null, x); n--;
            }
            return;
        }
        if (a.isObject() && b != null && b.isObject()) {
            for (var e : a.properties()) {
                if (b.has(e.getKey())) continue;
                JsonNode x = e.getValue();
                if (J.none(x) || (x.isString() && x.stringValue().isEmpty()) || ((x.isObject() || x.isArray()) && x.isEmpty())) continue;
                put.accept(e.getKey(), x);
            }
        }
    }
}
