package com.vidyaavikas.erp;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.*;
import java.util.concurrent.*;

/**
 * Question papers written by the paper-writing services, class and subject wise (v75, v80).
 * The teacher's class, subject, board, chosen chapters, exam, difficulty and pattern are sent; the answer is JSON.
 * Every paper has a time budget; what is missing is asked for again once.
 */
@Component
public class QpWriter {
    static final long BUDGET = System.getenv("QP_BUDGET") != null ? Long.parseLong(System.getenv("QP_BUDGET")) : AppEnv.MULTI ? 23000 : 50000;
    static final Map<String, String> BOARD = Map.of("CBSE", "CBSE (NCERT syllabus)", "Matric", "Tamil Nadu State Board (Samacheer Kalvi syllabus)");
    static final Map<String, String> LANG = Map.of("Hindi", "Write every question, option and answer in Hindi (Devanagari script).", "Tamil", "Write every question, option and answer in Tamil (Tamil script).");
    record Diff(String say, List<String> kinds) {}
    static final Map<String, Map<String, Diff>> DIFF = Map.of(
        "Matric", Map.of(
            "Easy", new Diff("EASY = BOOK BACK questions only: questions like the exercise questions printed at the end of each lesson in the Tamil Nadu State Board (Samacheer Kalvi) textbook. Direct, straight from the lesson, the kind students practise most.", List.of("Book back")),
            "Hard", new Diff("HARD = INTERIOR and TRICKY questions only. Interior questions come from inside the lesson text (definitions, facts, examples, diagrams and activities in the lesson), not from the book back exercises. Tricky questions test real understanding: application, reasoning, 'why' and 'what if', small twists on familiar ideas.", List.of("Interior", "Tricky")),
            "Mixed", new Diff("MIXED = BOOK BACK, INTERIOR and TRICKY together: about 40% book back, 40% interior and 20% tricky, spread through the paper.", List.of("Book back", "Interior", "Tricky"))),
        "CBSE", Map.of(
            "Easy", new Diff("EASY = NCERT TEXTBOOK questions only: questions like the NCERT in-text questions and the end-of-chapter exercises. Direct and straightforward.", List.of("NCERT")),
            "Hard", new Diff("HARD = HOTS and TRICKY questions only: competency-based questions that apply the concept to a new situation, analysis and reasoning, assertion–reason where the pattern asks for it, NCERT Exemplar level, and tricky questions that test real understanding.", List.of("HOTS", "Tricky")),
            "Mixed", new Diff("MIXED = NCERT, HOTS and TRICKY together: about 50% NCERT textbook style, 30% HOTS / competency-based and 20% tricky, spread through the paper.", List.of("NCERT", "HOTS", "Tricky"))));
    static final Map<String, String> TYPE = Map.of("mcq", "multiple choice with exactly 4 options", "fib", "fill in the blank (use ______ for the blank)", "short", "short answer",
        "long", "long answer", "case", "case-based / source-based question with a short passage and sub-parts");
    static final String SYSTEM = """
        You are an experienced Indian school teacher who sets exam question papers.
        Write original, clear, age-appropriate questions that match the class level and the board's syllabus exactly.
        Use only the chapters given. Spread questions fairly across those chapters. Never repeat a question.
        Follow the pattern exactly: the number of questions and the marks in each section.
        Multiple choice questions have exactly 4 options and one correct answer.
        Keep answers short: for multiple choice and fill in the blank, only the correct answer; for short answers, one or two lines; for long answers, 3 to 5 key points in one line separated by semicolons.
        Use simple Indian English with British spelling unless another language is asked for.
        Write maths as plain text that prints well: use √, ², ³, π, ×, ÷, ½ and fractions like 3/4. Never use LaTeX or backslashes.
        Follow the difficulty rule exactly and label every question with its kind.
        Reply with JSON only: {"questions":[{"section":0,"type":"mcq","marks":1,"kind":"...","question":"...","options":["...","...","...","..."],"answer":"...","chapter":"..."}]}""";

    /** any LaTeX that slips through becomes plain symbols */
    static String clean(String t) {
        return t.replaceAll("\\\\sqrt\\{([^}]*)\\}", "√($1)").replaceAll("\\\\frac\\{([^}]*)\\}\\{([^}]*)\\}", "$1/$2").replaceAll("\\^\\{?2\\}?", "²").replaceAll("\\^\\{?3\\}?", "³")
            .replace("\\pi", "π").replace("\\times", "×").replace("\\div", "÷").replaceAll("\\\\leq?", "≤").replaceAll("\\\\geq?", "≥").replace("\\neq", "≠")
            .replaceAll("\\$+", "").replaceAll("\\\\[a-zA-Z]+", "").replaceAll("[{}]", "");
    }
    static String S(JsonNode v, int n) { return J.S1(v, n); }

    private final Brain brain;
    private final ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor();
    public QpWriter(Brain brain) { this.brain = brain; }
    public boolean ready() { return !brain.active().isEmpty(); }

    record Sec(int i, String t, int n, int m, String type, String d) {}
    record Job(Sec x, int n, int ask, List<String> focus, int part, int parts) {}
    record Res(Brain.Answer a, int sec, int want) {}

    /** {questions, asked, short} or {err} */
    public ObjectNode write(ObjectNode b, Books.Material book) {
        long t0 = System.currentTimeMillis(), deadline = t0 + BUDGET;
        String cls = S(b.get("cls"), 20), sub = S(b.get("sub"), 60), grade0 = S(b.get("grade"), 10), grade = grade0.isEmpty() ? cls.split("-")[0] : grade0;
        String board = BOARD.getOrDefault(J.s(b, "board"), BOARD.get("Matric"));
        List<String> chapters = J.items(b.get("chapters")).stream().map(x -> S(x, 120)).filter(x -> !x.isEmpty()).limit(40).toList();
        List<Sec> sections = new ArrayList<>();
        List<JsonNode> sx = J.items(b.get("sections"));
        for (int i = 0; i < Math.min(10, sx.size()); i++) {
            JsonNode x = sx.get(i);
            String t = S(x.get("t"), 40);
            int n = Math.max(0, Math.min(40, Migrations.parseIntJs(J.s(x, "n")) == Integer.MIN_VALUE ? 0 : Migrations.parseIntJs(J.s(x, "n"))));
            int pm = Migrations.parseIntJs(J.s(x, "m")), m = Math.max(1, Math.min(20, pm == Integer.MIN_VALUE || pm == 0 ? 1 : pm));
            String type = TYPE.containsKey(J.s(x, "type")) ? J.s(x, "type") : "short";
            if (n > 0) sections.add(new Sec(i, t.isEmpty() ? "Section " + (i + 1) : t, n, m, type, S(x.get("d"), 80)));
        }
        int want = sections.stream().mapToInt(Sec::n).sum();
        if (sub.isEmpty() || chapters.isEmpty() || want == 0) return J.o("err", "Choose the chapters and the questions first.");
        if (want > 80) return J.o("err", "That is too many questions for one paper.");
        String bd = J.s(b, "board").equals("CBSE") ? "CBSE" : "Matric", dk = List.of("Easy", "Hard", "Mixed").contains(J.s(b, "diff")) ? J.s(b, "diff") : "Mixed";
        Diff D = DIFF.get(bd).get(dk);
        List<String> headL = new ArrayList<>(List.of("Class: " + (grade.equals("UKG") ? "UKG" : "Class " + grade) + " (section " + cls + ")", "Subject: " + sub, "Board: " + board,
            "Exam: " + (S(b.get("exam"), 60).isEmpty() ? "Unit test" : S(b.get("exam"), 60)),
            "Difficulty rule: " + D.say() + "\nLabel each question's \"kind\" as one of: " + String.join(", ", D.kinds()) + ".",
            "Chapters to cover:\n" + String.join("\n", java.util.stream.IntStream.range(0, chapters.size()).mapToObj(i -> (i + 1) + ". " + chapters.get(i)).toList())));
        if (J.t(b, "term") && !J.s(b, "term").equals("all")) headL.add("Term: Term " + S(b.get("term"), 3) + " only.");
        if (book != null && book.text() != null && !book.text().isEmpty())
            headL.add("The school's own book for this subject (use it as the source: questions must come from this text, in its words and facts):\n\"\"\"\n" + book.text() + "\n\"\"\"");
        String head = String.join("\n\n", headL);
        List<String> tailL = new ArrayList<>();
        if (LANG.containsKey(sub)) tailL.add(LANG.get(sub));
        if (J.t(b, "note")) tailL.add("Teacher's note: " + S(b.get("note"), 400));
        String tail = String.join("\n\n", tailL);
        /* small batches of about 6-8 questions, all written at the same time; batches of one section look at different chapters */
        List<Job> jobs = new ArrayList<>();
        for (Sec x : sections) {
            int parts = Math.max(1, (int) Math.ceil(x.n() / 8.0)), left = x.n();
            for (int j = 0; j < parts; j++) {
                int n = (int) Math.ceil((double) left / (parts - j)); left -= n;
                final int jj = j, pp = parts;
                List<String> focus = parts > 1 && chapters.size() > 1 ? java.util.stream.IntStream.range(0, chapters.size()).filter(ci -> ci % pp == jj % pp).mapToObj(chapters::get).toList() : chapters;
                jobs.add(new Job(x, n, x.m() <= 2 ? n + 1 : n, focus.isEmpty() ? chapters : focus, j, parts));
            }
        }
        List<Res> res = runAll(jobs, head, tail, deadline);
        /* one top-up round: ask again only for what is still missing in each section */
        Map<Integer, Integer> have = new HashMap<>();
        for (Res r : res) { int n = r.a().data() != null && r.a().data().path("questions").isArray() ? Math.min(r.want(), r.a().data().get("questions").size()) : 0; have.merge(r.sec(), n, Integer::sum); }
        List<Job> miss = new ArrayList<>();
        for (Sec x : sections) { int h = have.getOrDefault(x.i(), 0); if (h < x.n()) miss.add(new Job(x, x.n() - h, x.n() - h + 1, chapters, 0, 1)); }
        if (!miss.isEmpty() && !res.stream().allMatch(r -> "nokey".equals(r.a().err())) && deadline - System.currentTimeMillis() > 9000) res.addAll(runAll(miss, head, tail, deadline));
        if (res.stream().allMatch(r -> r.a().err() != null)) {
            String e = res.stream().filter(r -> r.a().err() != null).findFirst().map(r -> r.a().err()).orElse("");
            return J.o("err", e.equals("nokey") ? "Paper writing is not set up on the school server yet." : "The paper could not be written right now. Please try again in a minute.");
        }
        List<ObjectNode> list = new ArrayList<>();
        for (Res r : res) {
            if (r.a().data() == null || !r.a().data().path("questions").isArray()) continue;
            List<JsonNode> qs = J.items(r.a().data().get("questions"));
            for (JsonNode q : qs.subList(0, Math.min(r.want(), qs.size()))) {
                Sec sec = sections.stream().filter(x -> x.i() == r.sec()).findFirst().orElse(sections.get(0));
                List<String> opts = q.path("options").isArray() ? J.items(q.get("options")).stream().map(o -> clean(S(o, 200))).filter(o -> !o.isEmpty()).limit(4).toList() : null;
                String kind = D.kinds().stream().filter(k -> k.equalsIgnoreCase(J.s(q, "kind"))).findFirst().orElse(D.kinds().get(0));
                String a = clean(S(q.get("answer"), 600));
                ObjectNode o = J.o("kind", kind, "sec", sec.i(), "type", sec.type(), "marks", sec.m(), "q", clean(S(q.get("question"), 1200)),
                    "opts", sec.type().equals("mcq") && opts != null && opts.size() >= 2 ? J.strings(opts) : null, "a", a.isEmpty() ? "—" : a, "chName", S(q.get("chapter"), 120));
                if (J.s(o, "q").length() > 3) list.add(o);
            }
        }
        /* no repeated question, then exactly the asked number per section (the spares fill any gap) */
        Set<String> seen = new HashSet<>();
        List<ObjectNode> uniq = list.stream().filter(q -> seen.add(J.s(q, "q").toLowerCase().replaceAll("[^a-z0-9\\u0900-\\u0bff]+", " ").trim())).toList();
        ArrayNode out = J.arr();
        ArrayNode shortL = J.arr();
        for (Sec x : sections) {
            List<ObjectNode> s = uniq.stream().filter(q -> (int) J.n(q, "sec") == x.i()).limit(x.n()).toList();
            s.forEach(out::add);
            if (s.size() < x.n()) shortL.add(J.o("i", x.i(), "n", x.n() - s.size()));
        }
        return J.o("questions", out, "model", res.stream().map(r -> r.a().svc()).filter(Objects::nonNull).findFirst().orElse(null), "asked", want, "short", shortL, "ms", System.currentTimeMillis() - t0);
    }

    private List<Res> runAll(List<Job> jobs, String head, String tail, long deadline) {
        List<Future<Res>> fs = new ArrayList<>();
        for (Job job : jobs) fs.add(pool.submit(() -> {
            Sec x = job.x();
            String prompt = head + (job.parts() > 1 ? "\n\nFor this batch use mainly these chapters: " + String.join("; ", job.focus()) + "." : "")
                + "\n\nWrite only this part of the paper (use \"section\": " + x.i() + " for every question):\n" + x.t() + (x.d().isEmpty() ? "" : " (" + x.d() + ")")
                + ": exactly " + job.ask() + " question" + (job.ask() > 1 ? "s" : "") + " of " + x.m() + " mark" + (x.m() > 1 ? "s" : "") + " each, " + TYPE.get(x.type()) + "."
                + (tail.isEmpty() ? "" : "\n\n" + tail);
            Brain.Answer a = brain.askJSON(SYSTEM, prompt, Math.min(6000, 500 + job.ask() * (x.m() >= 4 ? 300 : 130)), deadline, 0.6, "qpaper");
            return new Res(a, x.i(), job.ask());
        }));
        List<Res> out = new ArrayList<>();
        for (Future<Res> f : fs) {
            try { out.add(f.get()); } catch (Exception e) { out.add(new Res(new Brain.Answer(null, null, null, "busy"), -1, 0)); }
        }
        return out;
    }
}
