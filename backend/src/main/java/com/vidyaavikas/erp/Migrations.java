package com.vidyaavikas.erp;

import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;

/** One-time changes to the data made by later versions (each runs once, then is remembered in the meta table or by what it added). */
@Component
public class Migrations {
    private final Store st;
    public Migrations(Store st) { this.st = st; }

    @PostConstruct
    public void run() {
        st.locked(() -> { director(); examWork(); admin(); hostel(); sign(); session(); pet(); });
    }
    private static String ts() { return J.iso(); }

    /** version 2.2: the director gives the final approval on big requests */
    void director() {
        if (st.meta("mig_director") != null) return;
        Set<String> names = new LinkedHashSet<>(List.of("APPROVALS"));
        ArrayNode A = st.arr("APPROVALS");
        for (JsonNode a : A.values()) {
            ArrayNode chain = J.arrOf((ObjectNode) a, "chain");
            boolean has = chain.values().stream().anyMatch(x -> J.s(x).equals("director"));
            if (!J.s(a, "status").equals("done") && st.rules.needsDirector(J.str(a)) && !has) chain.add("director");
        }
        ObjectNode P = J.find(st.get("OFFICE"), "okey", "principal");
        ObjectNode seq = st.obj("SEQ");
        if (A.values().stream().noneMatch(a -> J.s(a, "type").equals("hire"))) {
            long ap = (long) J.n(seq.get("AP")); seq.put("AP", ap + 1);
            A.insert(0, J.o("id", "AP-" + ap, "type", "hire", "title", "New faculty: R. Karthik (Physics)", "by", J.s(P, "id"), "chain", J.strings(List.of("principal", "director")),
                "step", 1, "sla", "3 working days", "raised", "Today 09:30",
                "data", J.o("kind", "teacher", "n", "R. Karthik", "subs", J.strings(List.of("Physics")), "qual", "M.Sc, B.Ed", "exp", 6, "basic", 46000, "joined", "Jan 2027",
                    "tet", "CTET", "tetTill", "Jun 2030", "phone", "", "email", "", "reason", "Physics load for Classes 9 to 12 is above 32 periods a week")));
            names.add("SEQ");
        }
        if (A.values().stream().noneMatch(a -> J.s(a, "type").equals("expense"))) {
            long ap = (long) J.n(seq.get("AP")); seq.put("AP", ap + 1);
            ObjectNode acc = J.find(st.get("OFFICE"), "okey", "accounts");
            A.insert(0, J.o("id", "AP-" + ap, "type", "expense", "title", "Smart boards for 4 classrooms · ₹1,20,000", "by", J.s(acc != null ? acc : P, "id"),
                "chain", J.strings(List.of("accounts", "principal", "director")), "step", 2, "sla", "3 working days", "raised", "Yesterday 15:20",
                "data", J.o("head", "Smart boards, 4 classrooms", "vendor", "EduTech Systems", "amount", 120000, "reason", "Classes 9-A, 10-A, 10-B and 12-A")));
            names.add("SEQ");
        }
        st.save(names); st.setMeta("mig_director", ts());
        System.out.println("Director approvals set up.");
    }

    /** v67: the exam cell login is closed; someone must hold the Exam work duty. Once: give it to the exam timetable in-charge. */
    void examWork() {
        if (st.meta("mig_examwork") != null) return;
        List<JsonNode> T = st.list("TEACHERS");
        if (T.stream().noneMatch(t -> J.t(t.path("duties"), "ew"))) {
            JsonNode t = T.stream().filter(x -> !J.t(x, "left") && J.t(x.path("duties"), "et")).findFirst()
                .orElse(T.stream().filter(x -> !J.t(x, "left") && !J.t(x, "ct")).findFirst().orElse(null));
            if (t != null) { J.objOf((ObjectNode) t, "duties").put("ew", true); st.save("TEACHERS"); System.out.println("Exam work duty given to " + J.s(t, "id") + " " + J.s(t, "n")); }
        }
        st.setMeta("mig_examwork", ts());
    }

    private Set<String> staffIds() {
        Set<String> ids = new HashSet<>();
        for (String n : new String[]{"TEACHERS", "OFFICE", "WORKERS"}) for (JsonNode x : st.list(n)) ids.add(J.s(x, "id"));
        return ids;
    }

    /** the admin login: one office record with okey "admin" */
    void admin() {
        if (J.find(st.get("OFFICE"), "okey", "admin") != null) return;
        Set<String> ids = new HashSet<>();
        for (String n : new String[]{"TEACHERS", "OFFICE"}) for (JsonNode x : st.list(n)) ids.add(J.s(x, "id"));
        String id = "EMP-200";
        for (int n = 200; ids.contains(id); n++) id = "EMP-" + String.format("%03d", n + 1);
        st.arr("OFFICE").add(J.o("id", id, "n", "Vijay Kumar", "okey", "admin", "qual", "B.Sc Computer Science", "joined", "Jun 2021", "basic", 32000, "police", "Jun 2021",
            "phone", "+91 98450 10200", "email", "admin@school.edu.in"));
        st.save("OFFICE"); System.out.println("Admin login added: " + id);
    }

    /** hostel: a warden login, rooms in a boys' and a girls' block, and some students from classes 6 to 12 who stay there */
    void hostel() {
        ObjectNode H = st.obj("HSTL");
        if (H == null) return;
        Set<String> changed = new LinkedHashSet<>();
        if (J.find(st.get("OFFICE"), "okey", "warden") == null) {
            Set<String> ids = staffIds();
            int n = 260; while (ids.contains("EMP-" + n)) n++;
            st.arr("OFFICE").add(J.o("id", "EMP-" + n, "n", "Kavitha Raman", "okey", "warden", "qual", "M.A, B.Ed", "joined", "Jun 2019", "basic", 30000, "police", "Jun 2023",
                "phone", "+91 98450 10260", "email", "warden@school.edu.in"));
            ObjectNode lb = st.obj("LEAVE_BAL");
            if (lb != null) lb.set("EMP-" + n, J.o("CL", 12, "SL", 12, "EL", 0));
            changed.add("OFFICE");
        }
        ArrayNode rooms = J.arrOf(H, "rooms");
        if (rooms.isEmpty()) {
            for (String b : new String[]{"B", "G"}) for (int i = 1; i <= 8; i++) rooms.add(J.o("id", b + "-" + (100 + i), "block", b, "beds", 4));
            List<JsonNode> pick = new ArrayList<>();
            int idx = 0;
            for (JsonNode s : st.list("STUDENTS")) {
                int g = parseIntJs(J.s(s, "cls"));
                if (g >= 6 && !J.t(s, "rte")) { if (idx % 6 == 0 && pick.size() < 40) pick.add(s); idx++; }
            }
            Map<String, Deque<Object[]>> free = new HashMap<>();
            for (String b : new String[]{"B", "G"}) {
                Deque<Object[]> q = new ArrayDeque<>();
                for (JsonNode r : rooms.values()) if (J.s(r, "block").equals(b)) for (int bed = 0; bed < (int) J.n(r, "beds"); bed++) q.add(new Object[]{J.s(r, "id"), bed});
                free.put(b, q);
            }
            ObjectNode stay = J.objOf(H, "stay");
            for (int i = 0; i < pick.size(); i++) {
                ObjectNode s = (ObjectNode) pick.get(i);
                s.put("hostel", true); s.putNull("route"); s.putNull("stop");
                if (i % 9 == 8) continue; /* a few wait for a room */
                Object[] spot = free.get(J.s(s, "gender").equals("F") ? "G" : "B").poll();
                if (spot != null) stay.set(J.s(s, "id"), J.o("room", spot[0], "bed", spot[1], "since", "Jun 2026"));
            }
            ObjectNode w = J.find(st.get("OFFICE"), "okey", "warden");
            H.put("phone", w != null ? J.s(w, "phone") : "");
            changed.add("HSTL"); changed.add("STUDENTS");
        }
        ObjectNode fp = st.obj("FEE_PLAN");
        if (fp != null && J.none(fp.get("hostel"))) { fp.put("hostel", 24000); changed.add("FEE_PLAN"); }
        if (!changed.isEmpty()) { st.save(changed); System.out.println("Hostel set up: warden login, rooms and hostel students."); }
    }
    static int parseIntJs(String s) { var m = java.util.regex.Pattern.compile("^\\s*(-?\\d+)").matcher(s); return m.find() ? Integer.parseInt(m.group(1)) : Integer.MIN_VALUE; }

    /** the principal's signature: start with the one the school gave (public/img/principal-sign.png) */
    void sign() {
        ObjectNode S = st.obj("SIGNS");
        if (S == null || J.t(S, "principal")) return;
        Path f = AppEnv.PUB.resolve("img/principal-sign.png");
        if (!Files.exists(f)) return;
        try { S.put("principal", "data:image/png;base64," + Base64.getEncoder().encodeToString(Files.readAllBytes(f))); } catch (Exception e) { return; }
        S.put("at", ts()); S.put("by", "School");
        st.save("SIGNS"); System.out.println("Principal's signature added.");
    }

    /** the default session timer is 1 hour for everyone (the admin can change it in System settings) */
    void session() {
        if (st.meta("sess60") != null || st.obj("SYS") == null) return;
        if (J.n(st.obj("SYS").get("staffMins")) == 480) { st.obj("SYS").put("staffMins", 60); st.save("SYS"); System.out.println("Session timer: staff now signed out after 1 hour without use."); }
        st.setMeta("sess60", ts());
    }

    /** P.E.T: two physical education teachers who take the Games periods */
    void pet() {
        String PE = "Physical Education";
        ArrayNode T = st.arr("TEACHERS");
        if (T.values().stream().anyMatch(t -> J.items(t.get("subs")).stream().anyMatch(x -> J.s(x).equals(PE)))) return;
        int n = 0;
        for (String c : new String[]{"TEACHERS", "OFFICE"}) for (JsonNode x : st.list(c)) {
            String[] p = J.s(x, "id").split("-");
            int v = p.length > 1 ? (int) J.n(J.M.getNodeFactory().stringNode(p[1]), 0) : 0;
            if (v < 400) n = Math.max(n, v);
        }
        int[] seq = {n};
        java.util.function.Function<String[], ObjectNode> mk = a -> J.o("id", "EMP-" + String.format("%03d", ++seq[0]), "n", a[0], "subs", J.strings(List.of(PE)), "ct", null,
            "exp", Integer.parseInt(a[2]), "qual", a[1], "tet", "—", "tetTill", "—", "joined", "Jun 2018", "basic", 36000, "police", "Jun 2024", "train", 20, "kind", "teacher",
            "sec", J.arr(), "duties", J.o("tt", false, "et", false, "obs", false), "phone", a[3], "email", "", "addr", "", "emName", "", "emPhone", "");
        ObjectNode p0 = mk.apply(new String[]{"K. Murugan", "B.P.Ed", "9", "+91 98450 10301"}), p1 = mk.apply(new String[]{"Revathi Shankar", "M.P.Ed", "6", "+91 98450 10302"});
        p0.putNull("ct"); p1.putNull("ct");
        T.add(p0); T.add(p1);
        st.obj("LEAVE_BAL").set(J.s(p0, "id"), J.o("CL", 12, "SL", 12, "EL", 0));
        st.obj("LEAVE_BAL").set(J.s(p1, "id"), J.o("CL", 12, "SL", 12, "EL", 0));
        ObjectNode G = st.obj("GRID"), ASSIGN = st.obj("ASSIGN");
        List<String> cls = new ArrayList<>(G.propertyNames());
        cls.sort(Migrations::numericCompare);
        java.util.function.Predicate<String> younger = c -> c.startsWith("UKG") || (parseIntJs(c) != Integer.MIN_VALUE && parseIntJs(c) <= 6);
        for (String c : cls) {
            ObjectNode mine = younger.test(c) ? p0 : p1, other = younger.test(c) ? p1 : p0;
            ASSIGN.put(c + "|" + PE, J.s(mine, "id"));
            for (var d : G.get(c).properties()) for (var p : d.getValue().properties()) {
                JsonNode cell = p.getValue();
                if (cell != null && cell.isObject() && J.s(cell, "sub").equals("Games")) {
                    String mid = J.s(mine, "id"), oid = J.s(other, "id");
                    String t = !busy(G, cls, mid, d.getKey(), p.getKey()) ? mid : !busy(G, cls, oid, d.getKey(), p.getKey()) ? oid : null;
                    if (t == null) ((ObjectNode) cell).putNull("t"); else ((ObjectNode) cell).put("t", t);
                }
            }
        }
        for (ObjectNode t : List.of(p0, p1)) { ArrayNode sec = J.arr(); for (String c : cls) if (J.s(ASSIGN, c + "|" + PE).equals(J.s(t, "id"))) sec.add(c); t.set("sec", sec); }
        st.save("TEACHERS", "LEAVE_BAL", "ASSIGN", "GRID");
        System.out.println("P.E.T added: " + J.s(p0, "id") + " " + J.s(p0, "n") + ", " + J.s(p1, "id") + " " + J.s(p1, "n"));
    }
    private static boolean busy(ObjectNode G, List<String> cls, String t, String d, String p) {
        for (String o : cls) { JsonNode cell = G.path(o).path(d).path(p); if (cell.isObject() && J.s(cell, "t").equals(t)) return true; }
        return false;
    }
    /** a.localeCompare(b, undefined, {numeric:true}) for class names like 2-A, 10-B, UKG-A */
    static int numericCompare(String a, String b) {
        int i = 0, j = 0;
        while (i < a.length() && j < b.length()) {
            char x = a.charAt(i), y = b.charAt(j);
            if (Character.isDigit(x) && Character.isDigit(y)) {
                int si = i, sj = j;
                while (i < a.length() && Character.isDigit(a.charAt(i))) i++;
                while (j < b.length() && Character.isDigit(b.charAt(j))) j++;
                int c = Long.compare(Long.parseLong(a.substring(si, i)), Long.parseLong(b.substring(sj, j)));
                if (c != 0) return c;
            } else {
                int c = Character.compare(Character.toLowerCase(x), Character.toLowerCase(y));
                if (c != 0) return c;
                i++; j++;
            }
        }
        return Integer.compare(a.length() - i, b.length() - j);
    }
}
