package com.vidyaavikas.erp;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;

/** Gate register: a month's register is kept and sent to HR, then entries older than 30 days are deleted. */
@Component
public class Gate {
    static final String[][] COLS = {{"date", "Date"}, {"kind", "Type"}, {"name", "Visitor"}, {"count", "People"}, {"meet", "To meet"}, {"vno", "Vehicle no."},
        {"vtype", "Vehicle type"}, {"driver", "Driver"}, {"phone", "Phone"}, {"purpose", "Purpose"}, {"kids", "Students on bus"}, {"in", "In"}, {"out", "Out"},
        {"by", "Entered by"}, {"outBy", "Out by"}};
    static final Map<String, String> KIND_T = Map.of("visitor", "Visitor", "vehicle", "Vehicle", "bus", "School bus");

    private final Store st;
    private final Mailer mail;
    private final History hist;
    public Gate(Store st, Mailer mail, History hist) { this.st = st; this.mail = mail; this.hist = hist; }

    public static String monthName(String ym) { return YearMonth.parse(ym).format(DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH)); }
    public static String ymNow() { return YearMonth.now().toString(); }
    /** "22 Dec 2026, 10:30 am" */
    public static String madeNow() { return LocalDateTime.now().format(DateTimeFormatter.ofPattern("d MMM yyyy, hh:mm a", Locale.ENGLISH)).replace("AM", "am").replace("PM", "pm"); }

    public String reportRows(String month) {
        List<String> r = st.db.queryForList("SELECT rows FROM gate_reports WHERE month=?", String.class, month);
        return r.isEmpty() ? null : r.get(0);
    }
    private static String sortKey(JsonNode x) { return J.s(x, "date") + J.s(x, "in"); }
    public static List<JsonNode> sorted(List<JsonNode> rows) { List<JsonNode> l = new ArrayList<>(rows); l.sort(Comparator.comparing(Gate::sortKey)); return l; }

    /** call with the records locked */
    public void archive() {
        ArrayNode L = st.arr("GATELOG");
        if (L == null || st.get("GATE_REPORTS") == null) return;
        String cur = ymNow();
        Set<String> changed = new LinkedHashSet<>();
        TreeSet<String> months = new TreeSet<>();
        for (JsonNode x : L.values()) { String m = J.clip(J.s(x, "date"), 7); if (m.matches("\\d{4}-\\d{2}") && m.compareTo(cur) < 0) months.add(m); }
        for (String m : months) {
            if (reportRows(m) != null) continue;
            List<JsonNode> rows = sorted(L.values().stream().filter(x -> J.s(x, "date").startsWith(m)).toList());
            String made = madeNow();
            st.db.update("INSERT OR REPLACE INTO gate_reports(month,made,count,rows) VALUES(?,?,?,?)", m, made, rows.size(), J.str(rows));
            ArrayNode G = J.arr();
            for (JsonNode r : st.list("GATE_REPORTS")) if (!J.s(r, "month").equals(m)) G.add(r);
            G.add(J.o("month", m, "name", monthName(m), "count", rows.size(), "made", made,
                "visitors", rows.stream().filter(x -> J.s(x, "kind").equals("visitor")).count(),
                "vehicles", rows.stream().filter(x -> J.s(x, "kind").equals("vehicle")).count(),
                "buses", rows.stream().filter(x -> J.s(x, "kind").equals("bus")).count()));
            List<JsonNode> gl = new ArrayList<>(G.values());
            gl.sort((a, b) -> J.s(b, "month").compareTo(J.s(a, "month")));
            ArrayNode sortedG = J.arr(); gl.forEach(sortedG::add);
            st.mem.put("GATE_REPORTS", sortedG);
            changed.add("GATE_REPORTS");
            /* tell HR (and the principal) that the month's register is ready to print */
            List<JsonNode> to = new ArrayList<>();
            for (JsonNode o : st.list("OFFICE")) if (J.s(o, "okey").equals("hr")) to.add(o);
            ObjectNode p = J.find(st.get("OFFICE"), "okey", "principal");
            if (p != null) to.add(p);
            for (JsonNode o : to) mail.queue(J.s(o, "id"), J.s(o, "n"), J.s(o, "email"), "Gate register for " + monthName(m) + " is ready",
                "The gate register for " + monthName(m) + " (" + rows.size() + " entries) is ready. Open Gate registers in the ERP to download or print it.", made, "ERP");
            changed.add("EMAILS"); changed.add("SEQ");
            hist.server("security", "Gate register", "Kept the gate register for " + monthName(m) + " (" + rows.size() + " entries) and sent it to HR", "Server");
        }
        /* delete entries older than 30 days, but only once their month has been kept */
        String cut = LocalDate.now().minusDays(30).toString();
        List<JsonNode> keep = new ArrayList<>();
        int old = 0;
        for (JsonNode x : L.values()) {
            String d = J.s(x, "date");
            if (d.compareTo(cut) < 0 && reportRows(J.clip(d, 7)) != null) old++; else keep.add(x);
        }
        if (old > 0) {
            ArrayNode n = J.arr(); keep.forEach(n::add); st.mem.put("GATELOG", n); changed.add("GATELOG");
            hist.server("security", "Gate register", "Deleted " + old + " gate entries older than 30 days (kept in the monthly register)", "Server");
        }
        if (!changed.isEmpty()) st.save(changed);
    }

    public static String csv(List<JsonNode> rows) {
        StringBuilder sb = new StringBuilder("\ufeff");
        List<String> head = new ArrayList<>();
        for (String[] c : COLS) head.add(c[1]);
        sb.append(String.join(",", head));
        for (JsonNode r : rows) {
            sb.append("\r\n");
            List<String> cells = new ArrayList<>();
            for (String[] c : COLS) {
                String v = c[0].equals("kind") ? KIND_T.getOrDefault(J.s(r, "kind"), J.s(r, "kind")) : J.s(r, c[0]);
                cells.add(v.matches("(?s).*[\",\n].*") ? "\"" + v.replace("\"", "\"\"") + "\"" : v);
            }
            sb.append(String.join(",", cells));
        }
        return sb.toString();
    }
}
