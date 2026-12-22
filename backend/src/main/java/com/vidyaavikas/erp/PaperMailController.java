package com.vidyaavikas.erp;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.*;

/** The school's mail account (principal and admin), question papers and the books they are written from. */
@RestController
public class PaperMailController {
    private final Store st;
    private final History hist;
    private final Views views;
    private final Mailer mail;
    private final QpWriter qp;
    private final Books books;
    public PaperMailController(Store st, History hist, Views views, Mailer mail, QpWriter qp, Books books) {
        this.st = st; this.hist = hist; this.views = views; this.mail = mail; this.qp = qp; this.books = books;
    }

    /* ---------------- email ---------------- */
    static void mailer(Sess s) { if (!(s.is("principal") || s.admin())) throw Api.err(403, "Only the principal and the admin set up the school's email."); }

    @GetMapping("/api/mail/setup")
    public void setup(@RequestAttribute("sess") Sess sess, HttpServletResponse res) {
        mailer(sess);
        ObjectNode c = Objects.requireNonNullElse(mail.cfg(), J.obj());
        Api.ok(res, J.o("host", J.s(c, "host"), "port", J.t(c, "port") ? c.get("port") : J.M.getNodeFactory().numberNode(587), "user", J.s(c, "user"), "from", J.s(c, "from"),
            "fromName", J.s(c, "fromName"), "hasPass", J.t(c, "pass"), "ready", mail.ready()));
    }
    @PostMapping("/api/mail/setup")
    public void setupSave(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        mailer(sess);
        ObjectNode b = Api.body(req, 8192), old = Objects.requireNonNullElse(mail.cfg(), J.obj());
        double p = J.n(b.get("port"), 587);
        ObjectNode c = J.o("host", J.clip(J.s(b, "host").trim(), 120), "port", (long) Math.max(1, Math.min(65535, p)), "user", J.clip(J.s(b, "user").trim(), 120),
            "from", J.clip(J.s(b, "from").trim(), 120), "fromName", J.clip(J.s(b, "fromName").trim(), 80),
            "pass", J.t(b, "pass") ? J.clip(J.s(b, "pass").replaceAll("\\s+", ""), 200) : (J.t(b, "clearPass") ? "" : J.s(old, "pass")));
        if (J.t(c, "from") && !Mailer.okAddr(J.s(c, "from"))) throw Api.err(400, "The school email address doesn't look right.");
        st.setMeta("smtp", J.str(c));
        boolean ready = mail.ready();
        ObjectNode ms = st.obj("MAIL_SETUP");
        if (ms != null) {
            ms.put("configured", ready); ms.put("from", J.s(c, "from")); ms.put("host", J.s(c, "host")); ms.set("port", c.get("port")); ms.put("user", J.s(c, "user"));
            ms.put("note", ready ? "Emails are sent from " + J.s(c, "from") + "." : "Emails are kept in this outbox until the school's mail account is set up.");
        }
        /* emails written before the account was set up stay in the outbox as they are (they may be out of date); new ones are sent */
        st.save("MAIL_SETUP", "EMAILS");
        hist.add(sess, "security", "Email", "Set up the school's mail account (" + (J.t(c, "from") ? J.s(c, "from") : "none") + ")", null, Api.ip(req));
        mail.flushSoon();
        Api.ok(res, views.withState(J.o("ok", true, "ready", ready), "data", sess, List.of("MAIL_SETUP", "EMAILS")));
    }
    @PostMapping("/api/mail/test")
    public void test(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        mailer(sess);
        ObjectNode b = Api.body(req, 4096);
        String to = J.s(b, "to").trim();
        if (!mail.ready()) throw Api.err(400, "Save the mail account (with its password) first.");
        try {
            mail.send(mail.cfg(), to, null, "Test email from the school ERP", "This is a test email from the Vidyaa Vikas ERP. If you can read it, the school's mail account works.");
            hist.add(sess, "change", "Email", "Sent a test email to " + to, null, Api.ip(req));
            Api.ok(res, J.o("ok", true));
        } catch (Exception e) { throw Api.err(400, e.getMessage()); }
    }

    /* ---------------- question papers ---------------- */
    @GetMapping("/api/ai/qpaper")
    public void qpReady(@RequestAttribute("sess") Sess sess, HttpServletResponse res) { Api.ok(res, J.o("ready", qp.ready())); }

    @PostMapping("/api/ai/qpaper")
    public void qpaper(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        ObjectNode b = Api.body(req, 32768);
        String cls = J.s(b, "cls"), sub = J.s(b, "sub");
        boolean mine = st.locked(() -> {
            JsonNode me = Objects.requireNonNullElse(J.find(st.get("TEACHERS"), "id", sess.uid()), J.obj());
            JsonNode as = st.get("ASSIGN") == null ? null : st.get("ASSIGN").get(cls + "|" + sub);
            boolean teaches = J.t(as) ? J.s(as).equals(sess.uid())
                : J.items(me.get("subs")).stream().anyMatch(x -> J.s(x).equals(sub)) && J.items(me.get("sec")).stream().anyMatch(x -> J.s(x).equals(cls));
            return sess.is("principal") || (sess.is("teacher") && teaches);
        });
        if (!mine) throw Api.err(403, "You can make papers only for the classes and subjects you teach.");
        List<String> chapters = J.items(b.get("chapters")).stream().map(J::s).toList();
        Books.Material bk = books.material(J.s(b, "board").equals("CBSE") ? "CBSE" : "Matric", J.t(b, "grade") ? J.s(b, "grade") : cls.split("-")[0], sub,
            J.t(b, "term") ? J.s(b, "term") : "all", chapters, 9000);
        ObjectNode r = qp.write(b, bk);
        if (J.t(r, "err")) throw Api.err(J.s(r, "err").startsWith("Paper writing is not set up") ? 503 : 400, J.s(r, "err"));
        hist.add(sess, "change", "Question paper", "Generated " + r.get("questions").size() + " questions for " + cls + " " + sub + " (" + (J.t(b, "diff") ? J.s(b, "diff") : "Mixed") + ")", null, Api.ip(req));
        ObjectNode o = J.o("questions", r.get("questions"), "asked", r.get("asked"), "short", r.get("short"));
        if (bk == null) o.putNull("book"); else o.set("book", J.strings(bk.names()));
        Api.ok(res, o);
    }

    /* ---------------- v81: books for question papers (the admin uploads them) ---------------- */
    static void notFamily(Sess s) { if (s.family()) throw Api.err(403, "Not for this login."); }

    @GetMapping("/api/qpbooks")
    public void bookList(@RequestAttribute("sess") Sess sess, @RequestParam(name = "board", required = false) String bd, @RequestParam(name = "grade", required = false) String g,
                         @RequestParam(name = "sub", required = false) String s, HttpServletResponse res) {
        notFamily(sess);
        if (bd != null && !bd.isEmpty() && g != null && !g.isEmpty() && s != null && !s.isEmpty()) { Api.ok(res, J.o("books", books.forKey(bd, g, s))); return; }
        if (!sess.admin()) throw Api.err(403, "Only the admin can see every book.");
        Api.ok(res, J.o("books", books.list()));
    }
    @PostMapping("/api/qpbooks")
    public void bookAdd(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        notFamily(sess);
        if (!sess.admin()) throw Api.err(403, "Only the admin can upload books.");
        ObjectNode b = Api.body(req, 4 * 1024 * 1024);
        String board = J.s(b, "board").equals("CBSE") ? "CBSE" : "Matric", grade = J.S1(b.get("grade"), 4), sub = J.S1(b.get("sub"), 60);
        String term = Books.TERMS.contains(J.s(b, "term")) ? J.s(b, "term") : "all";
        String text = J.clip(J.s(b, "text").replaceAll("[ \\t]+", " ").replaceAll("\\n{3,}", "\n\n").trim(), Books.MAX_TEXT);
        if (!grade.matches("^(UKG|LKG|\\d{1,2})$") || sub.isEmpty()) throw Api.err(400, "Choose the class and subject.");
        if (text.length() < 200) throw Api.err(400, "No text could be read from this PDF. It may be a scanned picture; upload a PDF with typed text.");
        String id = "BK-" + Auth.hex(Auth.randomBytes(5));
        int pages = Migrations.parseIntJs(J.s(b, "pages"));
        books.add(id, sess.uid(), board, grade, sub, term, J.S1(b.get("name"), 120).isEmpty() ? "Book" : J.S1(b.get("name"), 120), Math.max(0, pages == Integer.MIN_VALUE ? 0 : pages), text);
        hist.add(sess, "change", "Question paper books", "Uploaded \"" + J.S1(b.get("name"), 80) + "\" for " + (board.equals("CBSE") ? "CBSE" : "State Board") + " class " + grade + " " + sub + ", "
            + (term.equals("all") ? "all terms" : "term " + term), null, Api.ip(req));
        Api.ok(res, J.o("ok", true, "id", id, "books", books.list()));
    }
    @PostMapping("/api/qpbooks/{id:BK-[0-9a-f]+}/delete")
    public void bookDelete(@RequestAttribute("sess") Sess sess, @PathVariable String id, HttpServletRequest req, HttpServletResponse res) {
        notFamily(sess);
        if (!sess.admin()) throw Api.err(403, "Only the admin can remove books.");
        books.delete(id);
        hist.add(sess, "change", "Question paper books", "Removed a book " + id, null, Api.ip(req));
        Api.ok(res, J.o("ok", true, "books", books.list()));
    }
}
