package com.vidyaavikas.erp;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.NullNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Small JSON helpers that read values the way the old JavaScript server did (missing = "", 0 or false). */
public final class J {
    private J() {}

    public static final JsonMapper M = JsonMapper.builder().build();

    public static JsonNode parse(String s) { return s == null ? NullNode.instance : M.readTree(s); }
    public static String str(Object o) { return M.writeValueAsString(o); }
    public static ObjectNode obj() { return M.createObjectNode(); }
    public static ArrayNode arr() { return M.createArrayNode(); }

    public static boolean none(JsonNode n) { return n == null || n.isNull() || n.isMissingNode(); }

    /** String(x||"") */
    public static String s(JsonNode n) {
        if (none(n)) return "";
        if (n.isString()) return n.stringValue();
        if (n.isNumber()) return num(n.doubleValue(), n);
        if (n.isBoolean()) return String.valueOf(n.booleanValue());
        return str(n);
    }
    public static String s(JsonNode o, String f) { return o == null ? "" : s(o.get(f)); }

    private static String num(double d, JsonNode n) {
        if (n.isIntegralNumber()) return String.valueOf(n.longValue());
        if (d == Math.rint(d) && Math.abs(d) < 1e15) return String.valueOf((long) d);
        return String.valueOf(d);
    }

    /** JavaScript truthiness */
    public static boolean t(JsonNode n) {
        if (none(n)) return false;
        if (n.isBoolean()) return n.booleanValue();
        if (n.isNumber()) { double d = n.doubleValue(); return d != 0 && !Double.isNaN(d); }
        if (n.isString()) return !n.stringValue().isEmpty();
        return true;
    }
    public static boolean t(JsonNode o, String f) { return o != null && t(o.get(f)); }

    /** +x (NaN when it is not a number) */
    public static double n(JsonNode x) {
        if (none(x)) return x != null && x.isNull() ? 0 : Double.NaN;
        if (x.isNumber()) return x.doubleValue();
        if (x.isBoolean()) return x.booleanValue() ? 1 : 0;
        if (x.isString()) { String s = x.stringValue().trim(); if (s.isEmpty()) return 0; try { return Double.parseDouble(s); } catch (Exception e) { return Double.NaN; } }
        return Double.NaN;
    }
    public static double n(JsonNode o, String f) { return o == null ? Double.NaN : n(o.get(f)); }
    /** +x||def */
    public static double n(JsonNode x, double def) { double d = n(x); return d == 0 || Double.isNaN(d) ? def : d; }

    /** the items of an array (nothing when it is not one) */
    public static List<JsonNode> items(JsonNode a) {
        if (a == null || !a.isArray()) return Collections.emptyList();
        return new ArrayList<>(a.values());
    }
    public static ArrayNode arrOf(ObjectNode o, String f) {
        JsonNode x = o.get(f);
        if (x != null && x.isArray()) return (ArrayNode) x;
        return o.putArray(f);
    }
    public static ObjectNode objOf(ObjectNode o, String f) {
        JsonNode x = o.get(f);
        if (x != null && x.isObject()) return (ObjectNode) x;
        return o.putObject(f);
    }

    /** {k:v, ...}: values may be String, Number, Boolean, JsonNode or null (null values are left out, like undefined) */
    public static ObjectNode o(Object... kv) {
        ObjectNode o = obj();
        for (int i = 0; i + 1 < kv.length; i += 2) put(o, (String) kv[i], kv[i + 1]);
        return o;
    }
    public static ObjectNode put(ObjectNode o, String k, Object v) {
        if (v == null) return o;
        if (v instanceof JsonNode j) o.set(k, j);
        else if (v instanceof String s) o.put(k, s);
        else if (v instanceof Integer i) o.put(k, i);
        else if (v instanceof Long l) o.put(k, l);
        else if (v instanceof Double d) { if (d == Math.rint(d) && Math.abs(d) < 1e15) o.put(k, d.longValue()); else o.put(k, d); }
        else if (v instanceof Boolean b) o.put(k, b);
        else o.set(k, M.valueToTree(v));
        return o;
    }
    public static ArrayNode strings(Iterable<String> list) { ArrayNode a = arr(); list.forEach(a::add); return a; }

    /** find the first object in an array whose field equals the text */
    public static ObjectNode find(JsonNode a, String f, String v) {
        for (JsonNode x : items(a)) if (x.isObject() && v.equals(s(x, f))) return (ObjectNode) x;
        return null;
    }
    private static final java.time.format.DateTimeFormatter ISO = java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'").withZone(java.time.ZoneOffset.UTC);
    /** new Date().toISOString() */
    public static String iso() { return ISO.format(java.time.Instant.now()); }
    public static String clip(String s, int n) { return s.length() > n ? s.substring(0, n) : s; }
    /** String(v==null?"":v).trim().slice(0,n) */
    public static String S(JsonNode v, int n) { return clip(s(v).trim(), n); }
    /** String(v).replace(/\s+/g," ").trim().slice(0,n) */
    public static String S1(JsonNode v, int n) { return clip(s(v).replaceAll("\\s+", " ").trim(), n); }
}
