package com.vidyaavikas.erp;

import jakarta.servlet.http.HttpServletRequest;
import org.bouncycastle.crypto.generators.SCrypt;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Passwords, logins (sessions), account locks and wrong-password limits. */
@Component
public class Auth {
    public static final Map<String, String> DEFAULT_PW = Map.of("director", "director123", "principal", "principal123", "teacher", "teacher123",
        "office", "office123", "parent", "parent123", "student", "student123");
    /** portals removed: these staff stay on record but have no login */
    public static final List<String> NO_PORTAL = List.of("librarian", "nurse", "accounts");
    public static final Map<String, String> OFFICE_TITLE = Map.ofEntries(Map.entry("front", "Reception"), Map.entry("accounts", "Accountant"),
        Map.entry("exam", "Exam coordinator"), Map.entry("hr", "HR"), Map.entry("librarian", "Librarian"), Map.entry("transport", "Transport head"),
        Map.entry("gate", "Gate security"), Map.entry("nurse", "Nurse"), Map.entry("stores", "Stores"), Map.entry("warden", "Hostel warden"), Map.entry("admin", "Admin"));
    /** longest allowed idle time; the real limit comes from System settings */
    public static final long IDLE = 24 * 3600_000L;
    static final SecureRandom RND = new SecureRandom();

    private final Store st;
    public final Set<String> locks = ConcurrentHashMap.newKeySet();
    private final Map<String, long[]> fails = new ConcurrentHashMap<>();
    private final byte[] sessKey;

    public Auth(Store st) {
        this.st = st;
        String l = st.meta("locks");
        if (l != null) for (JsonNode x : J.parse(l).values()) locks.add(x.stringValue());
        String secret = System.getenv("VV_SECRET");
        if (secret == null && AppEnv.MULTI) secret = "vv-demo-" + Objects.requireNonNullElse(System.getenv("VERCEL_PROJECT_ID"), "vidyaa-vikas") + "-sessions";
        if (secret == null) secret = hex(randomBytes(32));
        sessKey = secret.getBytes(StandardCharsets.UTF_8);
    }
    public void saveLocks() { st.setMeta("locks", J.str(J.strings(locks))); }

    /* ---------------- passwords (scrypt, the same as Node's crypto.scryptSync(pw, salt, 32)) ---------------- */
    public static byte[] randomBytes(int n) { byte[] b = new byte[n]; RND.nextBytes(b); return b; }
    public static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }
    static String hashPw(String pw, String salt) {
        return hex(SCrypt.generate(pw.getBytes(StandardCharsets.UTF_8), salt.getBytes(StandardCharsets.UTF_8), 16384, 8, 1, 32));
    }
    public boolean checkPw(String uid, String kind, String pw) {
        List<Map<String, Object>> r = st.db.queryForList("SELECT salt,hash FROM passwords WHERE uid=?", uid);
        if (!r.isEmpty()) {
            String h = hashPw(pw, (String) r.get(0).get("salt"));
            return MessageDigest.isEqual(h.getBytes(StandardCharsets.UTF_8), ((String) r.get(0).get("hash")).getBytes(StandardCharsets.UTF_8));
        }
        String def = DEFAULT_PW.getOrDefault(kind, "");
        return MessageDigest.isEqual(pw.getBytes(StandardCharsets.UTF_8), def.getBytes(StandardCharsets.UTF_8));
    }
    public void setPw(String uid, String pw) {
        String salt = hex(randomBytes(16)), h = hashPw(pw, salt), at = J.iso();
        putPw(uid, salt, h, at);
        Shared s = st.shared;
        if (s != null) s.markPw(uid, salt, h, at);
    }
    public void putPw(String uid, String salt, String hash, String at) {
        st.db.update("INSERT INTO passwords(uid,salt,hash,changed) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET salt=excluded.salt,hash=excluded.hash,changed=excluded.changed", uid, salt, hash, at);
    }
    public static String newPassword() {
        String abc = "abcdefghjkmnpqrstuvwxyz", dig = "23456789";
        StringBuilder pw = new StringBuilder();
        for (int i = 0; i < 5; i++) pw.append(abc.charAt(RND.nextInt(abc.length())));
        for (int i = 0; i < 3; i++) pw.append(dig.charAt(RND.nextInt(dig.length())));
        return pw.toString();
    }

    /* ---------------- who may log in ---------------- */
    public record Found(String role, String uid, String okey, String kind, boolean noPortal) {}
    public Found findUser(String tab, String user) {
        String u = user == null ? "" : user.trim().toUpperCase();
        JsonNode OFFICE = st.get("OFFICE"), TEACHERS = st.get("TEACHERS");
        switch (tab == null ? "" : tab) {
            case "director": return u.equals("DIRECTOR") ? new Found("director", "director", null, "director", false) : null;
            case "principal": {
                ObjectNode p = J.find(OFFICE, "okey", "principal");
                return p != null && (u.equals("PRINCIPAL") || u.equals(J.s(p, "id"))) ? new Found("principal", J.s(p, "id"), null, "principal", false) : null;
            }
            case "teacher": { ObjectNode t = J.find(TEACHERS, "id", u); return t != null ? new Found("teacher", u, null, "teacher", false) : null; }
            case "admin": {
                for (JsonNode o : J.items(OFFICE)) if (J.s(o, "id").equals(u) && J.s(o, "okey").equals("admin")) return new Found("office", u, "admin", "office", false);
                return null;
            }
            /* v67: the exam cell login is closed; exam work is a faculty duty now */
            case "examcell": {
                for (JsonNode o : J.items(OFFICE)) if (J.s(o, "id").equals(u) && J.s(o, "okey").equals("exam")) return new Found(null, null, null, null, true);
                return null;
            }
            case "office": {
                for (JsonNode o : J.items(OFFICE)) if (J.s(o, "id").equals(u) && (NO_PORTAL.contains(J.s(o, "okey")) || J.s(o, "okey").equals("exam"))) return new Found(null, null, null, null, true);
                for (JsonNode o : J.items(OFFICE)) {
                    String k = J.s(o, "okey");
                    if (J.s(o, "id").equals(u) && !k.equals("principal") && !k.equals("exam") && !k.equals("admin")) return new Found("office", u, k, "office", false);
                }
                return null;
            }
            case "family": { ObjectNode s = J.find(st.get("STUDENTS"), "id", u); return s != null ? new Found("student", u, null, "family", false) : null; }
            default: return null;
        }
    }
    /** who may still use the ERP while the admin has it closed for maintenance */
    public static boolean maintOk(String role, String okey) {
        return "principal".equals(role) || "director".equals(role) || ("office".equals(role) && "admin".equals(okey));
    }

    /* ---------------- wrong passwords: 8 tries per 10 minutes per address ---------------- */
    public boolean tooMany(String ip) {
        long[] f = fails.get(ip);
        if (f == null) return false;
        if (System.currentTimeMillis() - f[1] > 10 * 60_000) { fails.remove(ip); return false; }
        return f[0] >= 8;
    }
    public void failed(String ip) { fails.compute(ip, (k, f) -> { if (f == null) f = new long[]{0, System.currentTimeMillis()}; f[0]++; return f; }); }
    public void clearFails(String ip) { fails.remove(ip); }

    /* ---------------- sessions ---------------- */
    private long idleOf(String role) {
        ObjectNode S = st.sys();
        double mins = J.n(role.equals("student") ? S.get("famMins") : S.get("staffMins"), 60);
        return Math.min(IDLE, (long) (Math.max(5, mins) * 60_000));
    }
    public Sess newSession(Found u, boolean parent) {
        String token = hex(randomBytes(32));
        long t = System.currentTimeMillis();
        st.db.update("INSERT INTO sessions(token,uid,role,okey,parent,created,seen) VALUES(?,?,?,?,?,?,?)", token, u.uid(), u.role(), u.okey(), parent ? 1 : 0, t, t);
        return new Sess(token, u.uid(), u.role(), u.okey(), parent);
    }
    /** the cookie value: the token, and on several server copies also a signed copy of the login */
    public String cookieValue(Sess s, long created) {
        if (!AppEnv.MULTI) return s.token();
        ObjectNode x = J.o("t", s.token(), "u", s.uid(), "r", s.role(), "o", s.okey(), "p", s.parent() ? 1 : 0, "c", created);
        if (s.okey() == null) x.putNull("o");
        String b = Base64.getUrlEncoder().withoutPadding().encodeToString(J.str(x).getBytes(StandardCharsets.UTF_8));
        return s.token() + "~" + b + "." + sign(b);
    }
    private String sign(String b) {
        try {
            Mac m = Mac.getInstance("HmacSHA256");
            m.init(new SecretKeySpec(sessKey, "HmacSHA256"));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(m.doFinal(b.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new RuntimeException(e); }
    }
    private JsonNode readSigned(String v) {
        int i = v.lastIndexOf('.');
        if (i < 1) return null;
        String b = v.substring(0, i), sig = v.substring(i + 1), ok = sign(b);
        if (!MessageDigest.isEqual(sig.getBytes(StandardCharsets.UTF_8), ok.getBytes(StandardCharsets.UTF_8))) return null;
        try { return J.parse(new String(Base64.getUrlDecoder().decode(b), StandardCharsets.UTF_8)); } catch (Exception e) { return null; }
    }
    private static final Pattern SID = Pattern.compile("(?:^|;\\s*)vv_sid=([a-f0-9]{64})(?:~([A-Za-z0-9_\\-]+\\.[A-Za-z0-9_\\-]+))?");

    public Sess sessionOf(HttpServletRequest req) {
        String ck = req.getHeader("Cookie");
        if (ck == null) return null;
        Matcher m = SID.matcher(ck);
        if (!m.find()) return null;
        String token = m.group(1);
        Map<String, Object> s = row(token);
        if (s == null && AppEnv.MULTI && m.group(2) != null) {
            JsonNode x = readSigned(m.group(2));
            if (x != null && J.s(x, "t").equals(token) && System.currentTimeMillis() - (long) J.n(x, "c") < IDLE) {
                String lockKey = J.s(x, "r").equals("student") ? J.s(x, "u") + (J.t(x, "p") ? ":parent" : ":student") : J.s(x, "u");
                if (!locks.contains(lockKey)) {
                    st.db.update("INSERT INTO sessions(token,uid,role,okey,parent,created,seen) VALUES(?,?,?,?,?,?,?)", token, J.s(x, "u"), J.s(x, "r"),
                        J.none(x.get("o")) ? null : J.s(x, "o"), J.t(x, "p") ? 1 : 0, (long) J.n(x, "c"), System.currentTimeMillis());
                    s = row(token);
                }
            }
        }
        if (s == null) return null;
        long t = System.currentTimeMillis(), seen = ((Number) s.get("seen")).longValue();
        String role = (String) s.get("role"), okey = (String) s.get("okey");
        if (t - seen > idleOf(role)) { drop(token); return null; }
        if (J.t(st.sys(), "maint") && !maintOk(role, okey)) { drop(token); return null; }
        if ("office".equals(role) && NO_PORTAL.contains(okey)) { drop(token); return null; }
        if (t - seen > 60_000) st.db.update("UPDATE sessions SET seen=? WHERE token=?", t, token);
        Object p = s.get("parent");
        return new Sess(token, (String) s.get("uid"), role, okey, p != null && ((Number) p).intValue() != 0);
    }
    private Map<String, Object> row(String token) {
        List<Map<String, Object>> r = st.db.queryForList("SELECT * FROM sessions WHERE token=?", token);
        return r.isEmpty() ? null : r.get(0);
    }
    public void drop(String token) { st.db.update("DELETE FROM sessions WHERE token=?", token); }
    /** sign out every device of a login; returns how many */
    public int dropAll(String uid, boolean parent) {
        return st.db.update("DELETE FROM sessions WHERE uid=? AND (role<>'student' OR parent=?)", uid, parent ? 1 : 0);
    }
    @Scheduled(fixedRate = 3600_000, initialDelay = 3600_000)
    public void oldSessions() { st.db.update("DELETE FROM sessions WHERE seen<?", System.currentTimeMillis() - IDLE); }

    /* ---------------- who is this ---------------- */
    public ObjectNode whoAmI(Sess s) {
        JsonNode user = null;
        if (s.is("director")) user = J.o("id", "director", "n", "Director", "okey", "director");
        else if (s.is("principal") || s.is("office")) user = J.find(st.get("OFFICE"), "id", s.uid());
        else if (s.is("teacher")) user = J.find(st.get("TEACHERS"), "id", s.uid());
        else user = J.find(st.get("STUDENTS"), "id", s.uid());
        String name = user == null ? s.uid() : J.t(user, "n") ? J.s(user, "n") : J.t(user, "name") ? J.s(user, "name") : s.uid();
        ObjectNode o = J.o("role", s.role(), "uid", s.uid(), "okey", s.okey(), "parent", s.parent(), "name", name);
        if (s.okey() == null) o.putNull("okey");
        return o;
    }
    public static String roleOf(Sess s) {
        if (s == null) return "";
        if (s.is("director")) return "Director";
        if (s.is("principal")) return "Principal";
        if (s.is("office")) return OFFICE_TITLE.getOrDefault(s.okey(), "Office");
        if (s.is("teacher")) return "Faculty";
        return s.parent() ? "Parent" : "Student";
    }

    /* ---------------- every login, for the admin's Logins page ---------------- */
    public ArrayNode accounts() {
        Map<String, String> pw = new HashMap<>();
        st.db.query("SELECT uid,changed FROM passwords", rs -> { pw.put(rs.getString(1), rs.getString(2)); });
        Map<String, long[]> live = new HashMap<>();
        st.db.query("SELECT uid,role,parent,seen FROM sessions", rs -> {
            String k = "student".equals(rs.getString(2)) ? rs.getString(1) + (rs.getInt(3) != 0 ? ":parent" : ":student") : rs.getString(1);
            long[] x = live.computeIfAbsent(k, z -> new long[2]);
            x[0]++; x[1] = Math.max(x[1], rs.getLong(4));
        });
        ArrayNode out = J.arr();
        java.util.function.Function<Object[], ObjectNode> row = a -> {
            String key = (String) a[0];
            long[] l = live.getOrDefault(key, new long[2]);
            ObjectNode o = J.o("key", key, "uid", a[1], "name", a[2], "kind", a[3], "who", a[4],
                "pw", pw.containsKey(key) ? "changed " + J.clip(Objects.requireNonNullElse(pw.get(key), ""), 10) : "demo password",
                "locked", locks.contains(key), "sessions", l[0], "seen", l[1]);
            if (a.length > 5 && a[5] != null) o.put("protect", (Boolean) a[5]);
            return o;
        };
        out.add(row.apply(new Object[]{"director", "director", "Director", "director", "Director", true}));
        for (JsonNode o : st.list("OFFICE")) {
            String k = J.s(o, "okey");
            if (NO_PORTAL.contains(k)) continue;
            boolean p = k.equals("principal");
            out.add(row.apply(new Object[]{J.s(o, "id"), J.s(o, "id"), J.s(o, "n"), p ? "principal" : "office", p ? "Principal" : OFFICE_TITLE.getOrDefault(k, "Office"), k.equals("admin")}));
        }
        for (JsonNode t : st.list("TEACHERS")) out.add(row.apply(new Object[]{J.s(t, "id"), J.s(t, "id"), J.s(t, "n"), "teacher", "Faculty", null}));
        for (JsonNode s : st.list("STUDENTS")) {
            String id = J.s(s, "id"), name = J.s(s, "name");
            out.add(row.apply(new Object[]{id + ":parent", id, J.t(s, "father") ? J.s(s, "father") : name + "'s parent", "parent", "Parent of " + name + " · " + J.s(s, "cls"), null}));
            out.add(row.apply(new Object[]{id + ":student", id, name, "student", "Student · " + J.s(s, "cls"), null}));
        }
        return out;
    }
    public ObjectNode accountOf(String key) {
        for (JsonNode a : accounts().values()) if (J.s(a, "key").equals(key)) return (ObjectNode) a;
        return null;
    }
}
