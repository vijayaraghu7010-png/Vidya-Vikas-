package com.vidyaavikas.erp;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.*;

/** v87 · phone notifications: turn on/off for this phone, and (principal, admin) send, switches, history */
@RestController
public class PushController {
    static final Set<String> GO = Set.of("home", "att", "hw", "results", "examtt", "notices", "ptm", "fees", "bus", "work", "marks", "timetable", "leave", "approvals", "admissions", "voice", "getapp");
    private final Push push;
    private final Store st;
    private final History hist;
    public PushController(Push push, Store st, History hist) { this.push = push; this.st = st; this.hist = hist; }

    static boolean sender(Sess s) { return s.is("principal") || s.admin(); }
    static void needSender(Sess s) { if (!sender(s)) throw Api.err(403, "Only the principal and the admin can send notifications."); }

    @GetMapping("/api/push/key")
    public void key(@RequestAttribute("sess") Sess sess, HttpServletResponse res) { Api.ok(res, J.o("key", push.publicKey(), "sender", sender(sess))); }

    @PostMapping("/api/push/subscribe")
    public void subscribe(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        JsonNode b = Api.body(req, 8192);
        push.subscribe(sess, b.get("sub"));
        /* this phone's previous registration (the browser replaced it) */
        String old = J.s(b, "old");
        if (!old.isEmpty() && !old.equals(J.s(b.get("sub"), "endpoint"))) push.unsubscribe(old);
        Api.ok(res, J.o("ok", true));
    }

    @PostMapping("/api/push/unsubscribe")
    public void unsubscribe(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        JsonNode b = Api.body(req, 4096);
        push.unsubscribe(J.s(b, "endpoint"));
        Api.ok(res, J.o("ok", true));
    }

    /** a test message to this login's own phones */
    @PostMapping("/api/push/test")
    public void test(@RequestAttribute("sess") Sess sess, HttpServletResponse res) {
        Push.Aim aim = new Push.Aim();
        if (sess.family()) aim.sids.add(sess.uid()); else aim.uids.add(sess.uid());
        ObjectNode row = push.send(aim, "🔔 Notifications are on", "This phone will get school messages from Vidyaa Vikas.", "home", sess.uid(), true, null);
        Api.ok(res, J.o("ok", true, "n", row.get("n")));
    }

    @GetMapping("/api/push/admin")
    public void admin(@RequestAttribute("sess") Sess sess, HttpServletResponse res) {
        needSender(sess);
        ObjectNode a = push.auto();
        ArrayNode rules = J.arr();
        for (String[] r : Push.AUTO) rules.add(J.o("k", r[0], "when", r[1], "who", r[2], "on", a.path(r[0]).asBoolean(true)));
        int fam = 0, staff = 0;
        for (JsonNode s : push.subs().values()) if (J.s(s, "role").equals("student")) fam++; else staff++;
        Api.ok(res, J.o("rules", rules, "log", push.log(), "phones", J.o("all", fam + staff, "family", fam, "staff", staff)));
    }

    @PostMapping("/api/push/auto")
    public void auto(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        needSender(sess);
        JsonNode b = Api.body(req, 4096);
        push.setAuto(b);
        hist.add(sess, "change", "Notifications", "Changed automatic notifications: " + J.str(b), null, Api.ip(req));
        Api.ok(res, J.o("ok", true));
    }

    /** who: everyone | parents | staff | grade (all sections) | cls (one section) */
    Push.Aim aimOf(JsonNode b) {
        Push.Aim a = new Push.Aim();
        String who = J.s(b, "who"), cls = J.s(b, "cls").trim(), grade = J.s(b, "grade").trim();
        switch (who) {
            case "everyone" -> a.all = true;
            case "parents" -> a.family = true;
            case "staff" -> a.staff = true;
            case "grade" -> { if (grade.isEmpty()) throw Api.err(400, "Choose the class."); a.fams.addAll(push.famsOfClasses(List.of(), List.of(grade))); }
            case "cls" -> { if (cls.isEmpty()) throw Api.err(400, "Choose the section."); a.fams.addAll(push.famsOfClasses(List.of(cls), List.of())); }
            default -> throw Api.err(400, "Choose who gets it.");
        }
        return a;
    }
    static String label(JsonNode b) {
        return switch (J.s(b, "who")) {
            case "everyone" -> "Everyone";
            case "parents" -> "All parents and students";
            case "staff" -> "All staff";
            case "grade" -> "Parents of Class " + J.s(b, "grade") + " (all sections)";
            case "cls" -> "Parents of Class " + J.s(b, "cls");
            default -> "?";
        };
    }

    @PostMapping("/api/push/count")
    public void count(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        needSender(sess);
        JsonNode b = Api.body(req, 4096);
        Push.Aim a = aimOf(b);
        Map<String, String> famOf = new HashMap<>();
        for (JsonNode s : push.students()) famOf.put(J.s(s, "id"), Push.famKey(s));
        int n = 0; for (JsonNode s : push.subs().values()) if (push.matches(s, a, famOf)) n++;
        Api.ok(res, J.o("n", n, "families", a.family || a.all ? -1 : a.fams.size()));
    }

    @PostMapping("/api/push/send")
    public void send(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        needSender(sess);
        JsonNode b = Api.body(req, 8192);
        String title = J.S1(b.get("title"), 80), body = J.S(b.get("body"), 300), go = J.s(b, "go");
        if (title.isEmpty()) throw Api.err(400, "Write a title.");
        if (body.isEmpty()) throw Api.err(400, "Write the message.");
        if (!GO.contains(go)) go = "home";
        Push.Aim a = aimOf(b);
        String lab = label(b);
        ObjectNode row = push.send(a, title, body, go, sess.uid(), false, lab);
        hist.add(sess, "change", "Notifications", "Sent a notification to " + lab + ": " + title, null, Api.ip(req));
        Api.ok(res, J.o("ok", true, "row", row));
    }
}
