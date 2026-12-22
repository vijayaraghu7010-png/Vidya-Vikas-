package com.vidyaavikas.erp;

import org.springframework.stereotype.Component;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.*;

/**
 * Books for question papers (v81): the admin uploads a PDF (textbook, guide or question bank) for a board, class,
 * subject and term (1, 2, 3 or all). The browser reads the PDF's text; only the text is kept here, in its own table.
 * When a teacher generates a paper for that class, subject and term, the questions are written from this text.
 */
@Component
public class Books {
    static final int MAX_TEXT = 600000;
    static final List<String> TERMS = List.of("1", "2", "3", "all");
    private final Store st;
    public Books(Store st) { this.st = st; }

    private ArrayNode rows(String sql, Object... args) {
        ArrayNode out = J.arr();
        st.db.query(sql, rs -> {
            ObjectNode o = J.obj();
            var md = rs.getMetaData();
            for (int i = 1; i <= md.getColumnCount(); i++) {
                Object v = rs.getObject(i);
                String k = md.getColumnLabel(i);
                if (v == null) o.putNull(k); else J.put(o, k, v instanceof Integer n ? (Object) n.longValue() : v);
            }
            out.add(o);
        }, args);
        return out;
    }
    public ArrayNode list() { return rows("SELECT id,at,by,board,grade,sub,term,name,pages,chars FROM qpbook ORDER BY board,grade,sub,term,at"); }
    public ArrayNode forKey(String b, String g, String s) { return rows("SELECT id,at,board,grade,sub,term,name,pages,chars FROM qpbook WHERE board=? AND grade=? AND sub=? ORDER BY term,at", b, g, s); }
    public void add(String id, String by, String board, String grade, String sub, String term, String name, int pages, String text) {
        st.db.update("INSERT INTO qpbook(id,at,by,board,grade,sub,term,name,pages,chars,text) VALUES(?,?,?,?,?,?,?,?,?,?,?)", id, System.currentTimeMillis(), by, board, grade, sub, term, name, pages, text.length(), text);
    }
    public void delete(String id) { st.db.update("DELETE FROM qpbook WHERE id=?", id); }

    public record Material(String text, List<String> names) {}
    /** the part of the book that fits the chosen chapters: paragraphs that name a chapter, with what follows them */
    public Material material(String board, String grade, String sub, String term, List<String> chapters, int limit) {
        List<String[]> rows = new ArrayList<>();
        st.db.query("SELECT name,term,text FROM qpbook WHERE board=? AND grade=? AND sub=?", rs -> { rows.add(new String[]{rs.getString(1), rs.getString(2), rs.getString(3)}); }, board, grade, sub);
        rows.removeIf(r -> !(term == null || term.isEmpty() || term.equals("all") || term.equals(r[1]) || "all".equals(r[1])));
        if (rows.isEmpty()) return null;
        List<String> names = rows.stream().map(r -> r[0]).distinct().toList();
        String text = String.join("\n\n", rows.stream().map(r -> r[2]).toList());
        if (text.length() <= limit) return new Material(text, names);
        String low = text.toLowerCase();
        List<Integer> hits = new ArrayList<>();
        for (String c : chapters) {
            String[] parts = c.toLowerCase().replaceFirst("^[a-z ]+:\\s*", "").split("[^a-z0-9\\u0b80-\\u0bff\\u0900-\\u097f]+");
            List<String> w = Arrays.stream(parts).filter(x -> x.length() > 3).limit(4).toList();
            if (w.isEmpty()) continue;
            int i = low.indexOf(String.join(" ", w));
            if (i < 0) i = low.indexOf(w.get(0));
            if (i >= 0) hits.add(i);
        }
        int share = limit / Math.max(1, hits.size());
        String out = "";
        if (!hits.isEmpty()) {
            List<String> pieces = new ArrayList<>();
            for (int i : new TreeSet<>(hits)) pieces.add(text.substring(i, Math.min(text.length(), i + share)));
            out = String.join("\n…\n", pieces);
        }
        if (out.length() < limit / 2) { /* chapter names not found: an even spread through the book */
            int parts = 6, each = limit / parts;
            List<String> pieces = new ArrayList<>();
            for (int p = 0; p < parts; p++) { int s = p * text.length() / parts; pieces.add(text.substring(s, Math.min(text.length(), s + each))); }
            out = String.join("\n…\n", pieces);
        }
        return new Material(J.clip(out, limit), names);
    }
}
