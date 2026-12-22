package com.vidyaavikas.erp;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.*;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * v87 · phone notifications (Web Push, free: no outside account).
 * Phones that turned notifications on are kept in meta "push_subs" with the login that turned them on.
 * Messages the app already writes to MSG_LOG ("Your child was marked absent", circulars, results...) become
 * notifications, plus approvals, admissions, exam duty, bus changes, voice notes and a daily attendance summary.
 * Each kind has an on/off switch (meta "push_auto"). The same text never reaches the same phone twice in 30 minutes.
 */
@Component
public class Push {
    static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    static final long SAME_GAP = 30 * 60_000L;
    /** the switches, in the order the settings page shows them */
    static final String[][] AUTO = {
            {"absent", "Child marked absent", "Parent"},
            {"homework", "Homework posted", "Parents and students"},
            {"exam", "Exam timetable, halls and hall tickets", "Parents, students and staff"},
            {"results", "Results published", "Parents and students"},
            {"notices", "Circulars, meetings and announcements", "Whoever the circular is for"},
            {"fees", "Fee reminders and payments", "Parent"},
            {"transport", "Bus delay, route change, child handed over", "Parents of that bus"},
            {"leave", "Leave or request approved or rejected", "The person who asked"},
            {"staffwork", "Duties, work, marks deadlines, timetable changes", "Staff"},
            {"voice", "New voice note", "The staff member it is for"},
            {"approvals", "New request waiting for approval", "Principal and office"},
            {"admissions", "New admission enquiry or application", "Principal and front office"},
            {"attsum", "Daily attendance summary (10:45)", "Principal and director"},
            {"version", "New app version", "Everyone"},
    };
    /** push services a phone may name; anything else is refused (the server must not call arbitrary addresses) */
    static final Pattern PUSH_HOST = Pattern.compile("(?i)^(fcm\\.googleapis\\.com|android\\.googleapis\\.com|updates\\.push\\.services\\.mozilla\\.com|push\\.services\\.mozilla\\.com|[\\w.-]+\\.push\\.apple\\.com|[\\w.-]+\\.notify\\.windows\\.com|[\\w.-]+\\.push\\.services\\.mozilla\\.com)$");
    static final Pattern CLASS_ID = Pattern.compile("\\b((?:UKG|LKG|PKG|\\d{1,2})-[A-Z])\\b");
    static final Pattern GRADE = Pattern.compile("(?i)\\bclass\\s+(UKG|LKG|\\d{1,2})\\b(?!-)");

    private final Store st;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final Map<String, Long> lastSent = new ConcurrentHashMap<>();
    private final Semaphore gate = new Semaphore(16);
    private final SecureRandom rnd = new SecureRandom();
    private ECParameterSpec P256;

    public Push(Store st) { this.st = st; }

    /* ================= keys ================= */
    static String b64(byte[] b) { return Base64.getUrlEncoder().withoutPadding().encodeToString(b); }
    static byte[] unb64(String s) { return Base64.getUrlDecoder().decode(s.trim().replace('+', '-').replace('/', '_').replace("=", "")); }
    static byte[] fixed(BigInteger v) { byte[] b = v.toByteArray(), o = new byte[32]; int n = Math.min(32, b.length); System.arraycopy(b, b.length - n, o, 32 - n, n); return o; }
    static byte[] raw(ECPublicKey k) { byte[] o = new byte[65]; o[0] = 4; System.arraycopy(fixed(k.getW().getAffineX()), 0, o, 1, 32); System.arraycopy(fixed(k.getW().getAffineY()), 0, o, 33, 32); return o; }
    synchronized ECParameterSpec p256() throws GeneralSecurityException {
        if (P256 == null) { AlgorithmParameters a = AlgorithmParameters.getInstance("EC"); a.init(new ECGenParameterSpec("secp256r1")); P256 = a.getParameterSpec(ECParameterSpec.class); }
        return P256;
    }
    ECPublicKey pubOf(byte[] raw) throws GeneralSecurityException {
        if (raw.length != 65 || raw[0] != 4) throw new GeneralSecurityException("bad key");
        ECPoint w = new ECPoint(new BigInteger(1, Arrays.copyOfRange(raw, 1, 33)), new BigInteger(1, Arrays.copyOfRange(raw, 33, 65)));
        return (ECPublicKey) KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(w, p256()));
    }
    KeyPair newPair() throws GeneralSecurityException { KeyPairGenerator g = KeyPairGenerator.getInstance("EC"); g.initialize(new ECGenParameterSpec("secp256r1"), rnd); return g.generateKeyPair(); }

    /** the server's own key pair (VAPID), made once and shared by every server copy */
    synchronized String[] vapid() {
        JsonNode v = J.parse(st.meta("push_vapid"));
        if (J.t(v, "pub") && J.t(v, "priv")) return new String[]{J.s(v, "pub"), J.s(v, "priv")};
        try {
            KeyPair kp = newPair();
            String pub = b64(raw((ECPublicKey) kp.getPublic())), priv = b64(fixed(((ECPrivateKey) kp.getPrivate()).getS()));
            st.setSharedMeta("push_vapid", J.str(J.o("pub", pub, "priv", priv)));
            return new String[]{pub, priv};
        } catch (GeneralSecurityException e) { throw new IllegalStateException(e); }
    }
    public String publicKey() { return vapid()[0]; }

    /* ================= phones ================= */
    synchronized ObjectNode subs() { JsonNode s = J.parse(st.meta("push_subs")); return s instanceof ObjectNode o ? o : J.obj(); }
    synchronized void saveSubs(ObjectNode s) { st.setSharedMeta("push_subs", J.str(s)); }
    static String idOf(String ep) { try { return Auth.hex(MessageDigest.getInstance("SHA-256").digest(ep.getBytes(StandardCharsets.UTF_8))).substring(0, 20); } catch (Exception e) { return Integer.toHexString(ep.hashCode()); } }

    public synchronized void subscribe(Sess sess, JsonNode sub) {
        String ep = J.s(sub, "endpoint");
        JsonNode keys = sub == null ? null : sub.get("keys");
        String k = J.s(keys, "p256dh"), a = J.s(keys, "auth");
        URI u;
        try { u = URI.create(ep); } catch (Exception e) { throw Api.err(400, "This phone's notification address is not valid."); }
        boolean testHost = "1".equals(System.getenv("VV_PUSH_TEST")) && "localhost".equals(u.getHost());   /* tests only */
        if (!testHost && (!"https".equals(u.getScheme()) || u.getHost() == null || !PUSH_HOST.matcher(u.getHost()).matches()) || ep.length() > 1000)
            throw Api.err(400, "This phone's notification service is not supported.");
        try { pubOf(unb64(k)); if (unb64(a).length != 16) throw new GeneralSecurityException("auth"); } catch (Exception e) { throw Api.err(400, "This phone's notification keys are not valid."); }
        ObjectNode s = subs();
        s.set(idOf(ep), J.o("ep", ep, "k", k, "a", a, "uid", sess.uid(), "role", sess.role(), "okey", sess.okey(), "parent", sess.parent(), "at", J.iso()));
        saveSubs(s);
    }
    public synchronized void unsubscribe(String ep) { ObjectNode s = subs(); if (s.remove(idOf(ep)) != null) saveSubs(s); }
    synchronized void drop(Set<String> ids) { if (ids.isEmpty()) return; ObjectNode s = subs(); boolean ch = false; for (String i : ids) ch |= s.remove(i) != null; if (ch) saveSubs(s); }
    public int phones() { return subs().size(); }

    /* ================= switches and history ================= */
    public synchronized ObjectNode auto() {
        JsonNode a = J.parse(st.meta("push_auto"));
        ObjectNode o = J.obj();
        for (String[] r : AUTO) o.put(r[0], !(a != null && a.has(r[0])) || J.t(a, r[0]));
        return o;
    }
    public synchronized void setAuto(JsonNode in) {
        ObjectNode o = auto();
        for (String[] r : AUTO) if (in != null && in.has(r[0])) o.put(r[0], J.t(in, r[0]));
        st.setSharedMeta("push_auto", J.str(o));
    }
    boolean on(String k) { return auto().path(k).asBoolean(true); }
    public synchronized ArrayNode log() { JsonNode l = J.parse(st.meta("push_log")); return l instanceof ArrayNode a ? a : J.arr(); }
    synchronized ObjectNode addLog(ObjectNode row) {
        ArrayNode l = log(); l.insert(0, row);
        while (l.size() > 300) l.remove(l.size() - 1);
        st.setSharedMeta("push_log", J.str(l));
        return row;
    }
    synchronized void finishLog(String id, int ok) {
        ArrayNode l = log();
        for (JsonNode r : l) if (J.s(r, "id").equals(id)) { ((ObjectNode) r).put("ok", ok); ((ObjectNode) r).put("done", true); }
        st.setSharedMeta("push_log", J.str(l));
    }

    /* ================= who gets it ================= */
    /** a group of people: everyone, all staff, all families, or named staff / roles / families / students */
    public static final class Aim {
        boolean all, staff, family;
        final Set<String> uids = new LinkedHashSet<>(), fams = new LinkedHashSet<>(), sids = new LinkedHashSet<>();
        boolean empty() { return !all && !staff && !family && uids.isEmpty() && fams.isEmpty() && sids.isEmpty(); }
        String label() {
            if (all) return "Everyone";
            List<String> p = new ArrayList<>();
            if (staff) p.add("All staff");
            if (family) p.add("All parents and students");
            if (!fams.isEmpty()) p.add(fams.size() + " famil" + (fams.size() == 1 ? "y" : "ies"));
            if (!sids.isEmpty()) p.add(sids.size() + " student" + (sids.size() == 1 ? "" : "s"));
            if (!uids.isEmpty()) p.add(String.join(", ", uids));
            return String.join(" + ", p);
        }
    }
    List<JsonNode> students() { return st.list("STUDENTS"); }
    List<JsonNode> teachers() { return st.list("TEACHERS"); }
    Set<String> famsOfClasses(Collection<String> cls, Collection<String> grades) {
        Set<String> f = new LinkedHashSet<>();
        for (JsonNode s : students()) {
            String c = J.s(s, "cls"), g = c.contains("-") ? c.substring(0, c.indexOf('-')) : c;
            if (cls.contains(c) || grades.stream().anyMatch(x -> x.equalsIgnoreCase(g))) f.add(famKey(s));
        }
        return f;
    }
    static String famKey(JsonNode s) { String f = J.s(s, "fam"); return f.isEmpty() ? "S:" + J.s(s, "id") : f; }
    String famOfStudent(String sid) { for (JsonNode s : students()) if (J.s(s, "id").equals(sid)) return famKey(s); return "S:" + sid; }

    /** turn the app's plain-words "to" ("Parents of Class 6-A", a father's name, "All teachers"...) into people */
    Aim resolve(String to) {
        Aim a = new Aim();
        String t = to == null ? "" : to.trim(), low = t.toLowerCase(Locale.ROOT);
        if (t.isEmpty()) return a;
        if (low.matches("^(everyone|all|all faculty, parents and students|all staff, parents and students|all parents and staff|all parents and students and staff)$")) { a.all = true; return a; }
        Set<String> cls = new LinkedHashSet<>(), grades = new LinkedHashSet<>();
        Matcher m = CLASS_ID.matcher(t); while (m.find()) cls.add(m.group(1));
        Matcher g = GRADE.matcher(t); while (g.find()) grades.add(g.group(1));
        boolean fam = low.contains("parent") || low.contains("student") || low.contains("famil");
        boolean stf = low.contains("teacher") || low.contains("faculty") || low.contains("staff");
        if (low.startsWith("class teacher") || low.startsWith("class in-charge")) {
            for (JsonNode x : teachers()) if (cls.contains(J.s(x, "ct"))) a.uids.add(J.s(x, "id"));
            return a;
        }
        if (fam && (!cls.isEmpty() || !grades.isEmpty())) { a.fams.addAll(famsOfClasses(cls, grades)); return a; }
        if (low.startsWith("all ") || low.equals("parents") || low.equals("staff")) {
            if (fam) a.family = true;
            if (stf) a.staff = true;
            if (a.family || a.staff) return a;
        }
        if (low.equals("principal")) { a.uids.add("role:principal"); return a; }
        if (low.equals("director")) { a.uids.add("role:director"); return a; }
        if (low.contains("accountant")) a.uids.add("okey:accounts");
        if (low.contains("transport head")) a.uids.add("okey:transport");
        if (low.contains("exam cell") || low.contains("exam work")) a.uids.add("okey:exam");
        if (low.contains("front office")) a.uids.add("okey:front");
        if (!a.uids.isEmpty()) return a;
        for (JsonNode x : teachers()) if (J.s(x, "n").equalsIgnoreCase(t)) a.uids.add(J.s(x, "id"));
        for (JsonNode x : st.list("WORKERS")) if (J.s(x, "n").equalsIgnoreCase(t)) a.uids.add(J.s(x, "id"));
        if (!a.uids.isEmpty()) return a;
        for (JsonNode s : students()) if (J.s(s, "father").equalsIgnoreCase(t) || J.s(s, "mother").equalsIgnoreCase(t) || J.s(s, "name").equalsIgnoreCase(t)) a.fams.add(famKey(s));
        return a;
    }
    /** a teacher may reach staff, the office and the families of their own classes; families only themselves */
    Aim allowedFor(Sess who, Aim a) {
        if (who == null || who.is("principal") || who.is("office") || who.is("director")) return a;
        Aim b = new Aim();
        if (who.family()) { String mine = famOfStudent(who.uid()); if (a.fams.contains(mine)) b.fams.add(mine); return b; }
        if (who.is("teacher")) {
            Set<String> myCls = new HashSet<>();
            for (JsonNode x : teachers()) if (J.s(x, "id").equals(who.uid())) {
                if (!J.s(x, "ct").isEmpty()) myCls.add(J.s(x, "ct"));
                J.items(x.get("sec")).forEach(c -> myCls.add(J.s(c)));
            }
            Set<String> ok = famsOfClasses(myCls, List.of());
            for (String f : a.fams) if (ok.contains(f)) b.fams.add(f);
            b.uids.addAll(a.uids);
        }
        return b;
    }
    boolean matches(JsonNode sub, Aim a, Map<String, String> famOf) {
        String role = J.s(sub, "role"), uid = J.s(sub, "uid");
        if (a.all) return true;
        if (role.equals("student")) {
            if (a.family || a.sids.contains(uid)) return true;
            return a.fams.contains(famOf.getOrDefault(uid, "S:" + uid));
        }
        if (a.staff) return true;
        return a.uids.contains(uid) || a.uids.contains("role:" + role) || (!J.s(sub, "okey").isEmpty() && a.uids.contains("okey:" + J.s(sub, "okey")));
    }

    /* ================= sending ================= */
    /** send to everyone the aim covers; returns the history row (ok is filled in when delivery ends) */
    public ObjectNode send(Aim aim, String title, String body, String go, String by, boolean auto, String audLabel) {
        title = J.clip(title.replaceAll("\\s+", " ").trim(), 80);
        body = J.clip(body.replaceAll("[ \\t]+", " ").trim(), 300);
        Map<String, String> famOf = new HashMap<>();
        for (JsonNode s : students()) famOf.put(J.s(s, "id"), famKey(s));
        List<Map.Entry<String, JsonNode>> to = new ArrayList<>();
        ObjectNode all = subs();
        all.properties().forEach(e -> { if (matches(e.getValue(), aim, famOf)) to.add(Map.entry(e.getKey(), e.getValue())); });
        long now = System.currentTimeMillis();
        String fp = title + "\n" + body;
        List<Map.Entry<String, JsonNode>> fresh = new ArrayList<>();
        for (var e : to) { Long t = lastSent.get(e.getKey() + "|" + fp); if (t == null || now - t > SAME_GAP) { fresh.add(e); lastSent.put(e.getKey() + "|" + fp, now); } }
        lastSent.entrySet().removeIf(e -> now - e.getValue() > SAME_GAP);
        String id = Auth.hex(Auth.randomBytes(6));
        ObjectNode row = J.o("id", id, "at", J.iso(), "by", by, "title", title, "body", body, "go", go, "aud", audLabel == null ? aim.label() : audLabel, "auto", auto);
        row.put("n", fresh.size()); row.put("ok", 0); row.put("done", fresh.isEmpty());
        if (auto && fresh.isEmpty()) return row;      /* automatic messages nobody receives are not logged */
        addLog(row);
        if (fresh.isEmpty()) return row;
        String payload = J.str(J.o("title", title, "body", body, "go", go, "tag", "vv-" + id));
        String[] key = vapid();
        Thread.startVirtualThread(() -> {
            AtomicInteger ok = new AtomicInteger();
            Set<String> gone = ConcurrentHashMap.newKeySet();
            List<Thread> ts = new ArrayList<>();
            for (var e : fresh) ts.add(Thread.startVirtualThread(() -> {
                try { gate.acquire(); } catch (InterruptedException ie) { return; }
                try {
                    int code = deliver(e.getValue(), payload, key);
                    if (code >= 200 && code < 300) ok.incrementAndGet();
                    else if (code == 404 || code == 410) gone.add(e.getKey());
                    else System.out.println("[push] not delivered (HTTP " + code + ")");
                } catch (Exception ex) { System.out.println("[push] not delivered (" + ex.getClass().getSimpleName() + ")"); }
                finally { gate.release(); }
            }));
            for (Thread t : ts) try { t.join(); } catch (InterruptedException ignored) {}
            drop(gone);
            finishLog(id, ok.get());
        });
        return row;
    }

    /** encrypt (RFC 8291, aes128gcm) and post to the phone's push service with a VAPID signature (RFC 8292) */
    int deliver(JsonNode sub, String payload, String[] key) throws Exception {
        String ep = J.s(sub, "ep");
        byte[] ua = unb64(J.s(sub, "k")), authSecret = unb64(J.s(sub, "a"));
        KeyPair eph = newPair();
        KeyAgreement ka = KeyAgreement.getInstance("ECDH"); ka.init(eph.getPrivate()); ka.doPhase(pubOf(ua), true);
        byte[] ecdh = ka.generateSecret(), as = raw((ECPublicKey) eph.getPublic());
        byte[] prkKey = hmac(authSecret, ecdh);
        byte[] keyInfo = cat("WebPush: info\0".getBytes(StandardCharsets.US_ASCII), ua, as, new byte[]{1});
        byte[] ikm = hmac(prkKey, keyInfo);
        byte[] salt = new byte[16]; rnd.nextBytes(salt);
        byte[] prk = hmac(salt, ikm);
        byte[] cek = Arrays.copyOf(hmac(prk, cat("Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.US_ASCII), new byte[]{1})), 16);
        byte[] nonce = Arrays.copyOf(hmac(prk, cat("Content-Encoding: nonce\0".getBytes(StandardCharsets.US_ASCII), new byte[]{1})), 12);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
        byte[] ct = c.doFinal(cat(payload.getBytes(StandardCharsets.UTF_8), new byte[]{2}));
        ByteBuffer body = ByteBuffer.allocate(16 + 4 + 1 + 65 + ct.length);
        body.put(salt).putInt(4096).put((byte) 65).put(as).put(ct);
        URI u = URI.create(ep);
        HttpRequest req = HttpRequest.newBuilder(u).timeout(Duration.ofSeconds(20))
                .header("TTL", "86400").header("Urgency", "high").header("Content-Encoding", "aes128gcm")
                .header("Content-Type", "application/octet-stream")
                .header("Authorization", "vapid t=" + jwt(u.getScheme() + "://" + u.getHost(), key) + ", k=" + key[0])
                .POST(HttpRequest.BodyPublishers.ofByteArray(body.array())).build();
        return http.send(req, HttpResponse.BodyHandlers.discarding()).statusCode();
    }
    String jwt(String aud, String[] key) throws GeneralSecurityException {
        String h = b64("{\"typ\":\"JWT\",\"alg\":\"ES256\"}".getBytes(StandardCharsets.UTF_8));
        String p = b64(J.str(J.o("aud", aud, "exp", System.currentTimeMillis() / 1000 + 12 * 3600, "sub", "https://vidyaa-vikas-erp.onrender.com")).getBytes(StandardCharsets.UTF_8));
        PrivateKey pk = KeyFactory.getInstance("EC").generatePrivate(new ECPrivateKeySpec(new BigInteger(1, unb64(key[1])), p256()));
        Signature s = Signature.getInstance("SHA256withECDSAinP1363Format"); s.initSign(pk);
        s.update((h + "." + p).getBytes(StandardCharsets.US_ASCII));
        return h + "." + p + "." + b64(s.sign());
    }
    static byte[] hmac(byte[] k, byte[] d) throws GeneralSecurityException { Mac m = Mac.getInstance("HmacSHA256"); m.init(new SecretKeySpec(k, "HmacSHA256")); return m.doFinal(d); }
    static byte[] cat(byte[]... xs) { int n = 0; for (byte[] x : xs) n += x.length; byte[] o = new byte[n]; int i = 0; for (byte[] x : xs) { System.arraycopy(x, 0, o, i, x.length); i += x.length; } return o; }

    /* ================= automatic ================= */
    /** what kind of app message it is: which switch, which page, which title */
    static String[] kindOf(String kind, String text) {
        String low = text.toLowerCase(Locale.ROOT);
        return switch (kind) {
            case "absent", "attendance" -> new String[]{"absent", "att", "📋 Attendance"};
            case "homework" -> new String[]{"homework", "hw", "📚 Homework"};
            case "report" -> new String[]{"results", "results", "🏆 Results"};
            case "exam" -> low.contains("result") ? new String[]{"results", "results", "🏆 Results"}
                    : low.contains("marks entry") ? new String[]{"staffwork", "marks", "✍️ Marks entry"}
                    : new String[]{"exam", "examtt", "📝 Exams"};
            case "notice", "consent", "library", "assembly" -> new String[]{"notices", "notices", "📢 Circular"};
            case "emergency" -> new String[]{"notices", "notices", "🚨 Emergency"};
            case "ptm" -> new String[]{"notices", "ptm", "📢 Parent meeting"};
            case "paid" -> new String[]{"fees", "fees", "💳 Payment received"};
            case "feedue" -> new String[]{"fees", "fees", "💳 Fee reminder"};
            case "bus", "pickup" -> new String[]{"transport", "bus", "🚌 Transport"};
            case "work" -> new String[]{"staffwork", "work", "📌 Work"};
            case "marks" -> new String[]{"staffwork", "marks", "✍️ Marks entry"};
            case "timetable" -> new String[]{"staffwork", "timetable", "🔁 Timetable"};
            case "cover", "handover" -> new String[]{"staffwork", "home", "🔁 Substitution"};
            case "obs" -> new String[]{"staffwork", "obs", "👀 Observation"};
            case "approval" -> new String[]{"approvals", "approvals", "⏳ Waiting for approval"};
            case "unmarked" -> new String[]{"staffwork", "att", "📋 Attendance"};
            default -> new String[]{"staffwork", "home", "Vidyaa Vikas"};
        };
    }
    static Map<String, JsonNode> byId(JsonNode a) { Map<String, JsonNode> m = new LinkedHashMap<>(); for (JsonNode x : J.items(a)) if (x != null && x.isObject()) m.put(J.s(x, "id"), x); return m; }

    /** after a save: turn what changed into notifications (runs on its own thread; never fails the save) */
    public void afterSave(Sess who, Map<String, JsonNode> before, Map<String, JsonNode> after) {
        Thread.startVirtualThread(() -> {
            try { react(who, before, after); } catch (Exception e) { System.out.println("[push] " + e); }
        });
    }
    void react(Sess who, Map<String, JsonNode> before, Map<String, JsonNode> after) {
        String by = who == null ? "system" : who.uid();
        /* 1. the app's own messages */
        if (after.containsKey("MSG_LOG")) {
            Set<String> old = new HashSet<>();
            for (JsonNode m : J.items(before.get("MSG_LOG"))) old.add(J.str(m));
            for (JsonNode m : J.items(after.get("MSG_LOG"))) {
                if (old.contains(J.str(m))) continue;
                String text = J.s(m, "text"), kind = J.s(m, "kind");
                String[] k = kindOf(kind, text);
                if (!on(k[0])) continue;
                /* director approvals come from the server's own rules (no person) */
                Aim aim = allowedFor(kind.equals("approval") ? null : who, resolve(J.s(m, "to")));
                if (aim.empty()) continue;
                send(aim, k[2], text, k[1], by, true, J.s(m, "to"));
            }
        }
        /* maintenance switched on or off by the admin → everyone */
        if (after.containsKey("SYS")) {
            boolean was = J.t(before.get("SYS"), "maint"), now = J.t(after.get("SYS"), "maint");
            if (was != now) {
                Aim aim = new Aim(); aim.all = true;
                String msg = J.s(after.get("SYS"), "maintMsg").trim();
                if (now) send(aim, "🔧 ERP under maintenance", msg.isEmpty() ? "The ERP is closed for maintenance for a short while. Please try again later." : msg, "home", by, false, "Everyone");
                else send(aim, "✅ ERP is open again", "Maintenance is over. You can sign in now.", "home", by, false, "Everyone");
            }
        }
        /* 2. requests: decided → the person who asked; waiting → the principal or that office */
        if (after.containsKey("APPROVALS")) {
            Map<String, JsonNode> was = byId(before.get("APPROVALS"));
            for (JsonNode a : J.items(after.get("APPROVALS"))) {
                JsonNode b = was.get(J.s(a, "id"));
                boolean doneNow = J.s(a, "status").equals("done") && (b == null || !J.s(b, "status").equals("done"));
                if (doneNow && on("leave")) {
                    Aim aim = new Aim();
                    String asker = J.s(a, "by"), sid = J.s(a.path("data"), "sid");
                    if (asker.startsWith("EMP-")) aim.uids.add(asker);
                    else if (!sid.isEmpty()) aim.fams.add(famOfStudent(sid));
                    if (!aim.empty()) {
                        String res = J.s(a, "result").isEmpty() ? "decided" : J.s(a, "result").toLowerCase(Locale.ROOT);
                        send(aim, "✅ Request " + res, J.s(a, "title") + " was " + res + ".", J.s(a, "type").equals("leave") ? "leave" : "home", by, true, null);
                    }
                }
                if (J.s(a, "status").isEmpty() && on("approvals")) {
                    String nowAt = stepRole(a), wasAt = b == null ? "" : stepRole(b);
                    if (!nowAt.equals(wasAt) && (nowAt.equals("principal") || Set.of("accounts", "front", "exam", "hr").contains(nowAt))) {
                        Aim aim = new Aim(); aim.uids.add(nowAt.equals("principal") ? "role:principal" : "okey:" + nowAt);
                        send(aim, "⏳ New request", "Waiting for your approval: " + J.s(a, "title"), "approvals", by, true, nowAt.equals("principal") ? "Principal" : nowAt);
                    }
                }
            }
        }
        /* 3. admissions */
        if (on("admissions")) {
            for (String[] c : new String[][]{{"APPLICATIONS", "New admission application"}, {"ENQUIRIES", "New admission enquiry"}, {"ADM_REQ", "New admission waiting for approval"}}) {
                if (!after.containsKey(c[0])) continue;
                Map<String, JsonNode> was = byId(before.get(c[0]));
                for (JsonNode x : J.items(after.get(c[0]))) {
                    if (was.containsKey(J.s(x, "id"))) continue;
                    JsonNode d = x.has("d") ? x.get("d") : x;
                    String who2 = J.s(d, "child").isEmpty() ? J.s(d, "name") : J.s(d, "child");
                    String cls = J.s(d, "grade").isEmpty() ? J.s(d, "cls") : J.s(d, "grade");
                    Aim aim = new Aim(); aim.uids.add("role:principal"); if (!c[0].equals("ADM_REQ")) aim.uids.add("okey:front");
                    send(aim, "📝 " + c[1], (who2.isEmpty() ? "A new child" : who2) + (cls.isEmpty() ? "" : " · " + cls), "admissions", by, true, "Principal and front office");
                }
            }
        }
        /* 4. exam duty: a timetable is published → each invigilator hears their own rows */
        if (after.containsKey("EXAM_TT") && on("staffwork")) {
            Map<String, JsonNode> was = byId(before.get("EXAM_TT"));
            for (JsonNode t : J.items(after.get("EXAM_TT"))) {
                JsonNode b = was.get(J.s(t, "id"));
                if (!J.s(t, "status").equals("published") || (b != null && J.s(b, "status").equals("published"))) continue;
                Map<String, List<String>> per = new LinkedHashMap<>();
                for (JsonNode r : J.items(t.get("rows"))) {
                    String inv = J.s(r, "invig"); if (inv.isEmpty()) continue;
                    per.computeIfAbsent(inv, x -> new ArrayList<>()).add(J.s(r, "cls") + " " + J.s(r, "date") + " " + J.s(r, "session") + (J.s(r, "room").isEmpty() ? "" : " (" + J.s(r, "room") + ")"));
                }
                per.forEach((uid, rows) -> {
                    Aim aim = new Aim(); aim.uids.add(uid);
                    send(aim, "🗓️ Exam duty", J.s(t, "exam") + ": you invigilate " + String.join(", ", rows.subList(0, Math.min(4, rows.size()))) + (rows.size() > 4 ? " and " + (rows.size() - 4) + " more" : ""), "examtt", by, true, null);
                });
            }
        }
        /* 5. a new duty for a teacher */
        if (after.containsKey("TEACHERS") && on("staffwork")) {
            Map<String, JsonNode> was = byId(before.get("TEACHERS"));
            Map<String, String> names = Map.of("tt", "Timetable in-charge", "obs", "Observer", "et", "Exam timetable", "ew", "Exam work");
            for (JsonNode t : J.items(after.get("TEACHERS"))) {
                JsonNode b = was.get(J.s(t, "id")); if (b == null) continue;
                List<String> got = new ArrayList<>();
                names.forEach((k, n) -> { if (J.t(t.path("duties"), k) && !J.t(b.path("duties"), k)) got.add(n); });
                if (got.isEmpty()) continue;
                Aim aim = new Aim(); aim.uids.add(J.s(t, "id"));
                send(aim, "🗓️ New duty", "You have been given a new duty: " + String.join(", ", got) + ". Open the app to see it.", "home", by, true, null);
            }
        }
        /* 6. the bus: a delay or a route change → parents of that bus */
        if (after.containsKey("ROUTES") && on("transport")) {
            Map<String, JsonNode> was = byId(before.get("ROUTES"));
            for (JsonNode r : J.items(after.get("ROUTES"))) {
                JsonNode b = was.get(J.s(r, "id")); if (b == null) continue;
                String s = J.s(r, "status");
                boolean delay = !s.equals(J.s(b, "status")) && s.toLowerCase(Locale.ROOT).matches(".*(delay|late|break ?down|stuck|traffic|cancel).*");
                boolean stops = !J.str(r.path("stops")).equals(J.str(b.path("stops")));
                if (!delay && !stops) continue;
                Aim aim = new Aim();
                for (JsonNode st2 : students()) if (J.s(st2, "route").equals(J.s(r, "id"))) aim.fams.add(famKey(st2));
                if (aim.empty()) continue;
                String bus = J.s(r, "bus").split("·")[0].trim();
                send(aim, "🚌 " + (delay ? "Bus delay" : "Route change"), delay ? bus + ": " + s : bus + ": the stops have changed. Open the app to see the new route.", "bus", by, true, "Parents of " + bus);
            }
        }
    }
    static String stepRole(JsonNode a) {
        List<JsonNode> ch = J.items(a.get("chain")); int i = (int) J.n(a.get("step"), 0);
        if (J.none(a.get("step"))) i = 0;
        return i >= 0 && i < ch.size() ? J.s(ch.get(i)) : "";
    }

    /** a voice note was sent */
    public void voice(String from, String fromName, String to) {
        if (!on("voice")) return;
        Aim aim = new Aim(); aim.uids.add(to);
        Thread.startVirtualThread(() -> send(aim, "🎙️ New voice note", "From " + fromName + ". Tap to listen.", "voice", from, true, null));
    }

    /** 10:45 on school days: absent count per class to the principal and director */
    @Scheduled(cron = "0 45 10 * * MON-SAT", zone = "Asia/Kolkata")
    public void attendanceSummary() {
        if (!on("attsum")) return;
        String day = LocalDate.now(IST).toString();
        if (day.equals(st.meta("push_attsum_day"))) return;
        Map<String, Integer> abs = new TreeMap<>(); int total = 0, marked = 0, classes = 0;
        JsonNode reg = st.get("TODAY_REG");
        if (reg == null || !reg.isObject()) return;
        for (Map.Entry<String, JsonNode> e : reg.properties()) {
            classes++;
            if (!J.t(e.getValue(), "marked")) continue;
            marked++;
            int n = 0; for (JsonNode v : e.getValue().path("marks").values()) if (J.s(v).equals("A")) n++;
            if (n > 0) abs.put(e.getKey(), n);
            total += n;
        }
        if (marked == 0) return;
        st.setSharedMeta("push_attsum_day", day);
        List<String> top = abs.entrySet().stream().sorted((a, b) -> b.getValue() - a.getValue()).limit(6).map(e -> "Class " + e.getKey() + ": " + e.getValue() + " absent").toList();
        String body = total + " absent today in " + marked + " of " + classes + " classes" + (top.isEmpty() ? "." : ". " + String.join(" · ", top));
        Aim aim = new Aim(); aim.uids.add("role:principal"); aim.uids.add("role:director");
        send(aim, "📋 Attendance today", body, "att", "system", true, "Principal and director");
    }

    /** a new version of the phone app (public/app/version.json) → everyone, once */
    @org.springframework.context.event.EventListener(org.springframework.boot.context.event.ApplicationReadyEvent.class)
    public void versionCheck() {
        try {
            /* read the shared settings first (in the cloud this copy starts empty) */
            Shared sh = st.shared;
            if (sh != null) st.locked(sh::pull);
            JsonNode v = J.parse(java.nio.file.Files.readString(AppEnv.PUB.resolve("app").resolve("version.json")));
            String now = J.s(v, "version"), was = st.meta("push_appver");
            if (now.isEmpty() || now.equals(was)) return;
            st.setSharedMeta("push_appver", now);
            if (was == null || was.isEmpty() || !on("version")) return;
            Aim aim = new Aim(); aim.all = true;
            send(aim, "⬆️ App update", "A new version of the Vidyaa Vikas app (" + now + ") is ready. Tap to update.", "getapp", "system", true, "Everyone");
        } catch (Exception ignored) {}
    }
}
