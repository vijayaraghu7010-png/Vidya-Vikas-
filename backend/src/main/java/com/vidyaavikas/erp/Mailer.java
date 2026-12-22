package com.vidyaavikas.erp;

import jakarta.mail.AuthenticationFailedException;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Email through the school's mail account (e.g. Gmail with an app password: smtp.gmail.com, port 465 or 587).
 * The account (with its password) is kept in the meta table on this computer only. MAIL_SETUP, which every
 * staff browser receives, holds no password. Emails waiting in the outbox are sent every 30 seconds.
 */
@Component
public class Mailer {
    private static final Pattern OK = Pattern.compile("^[^@\\s<>\"]+@[^@\\s<>\"]+\\.[^@\\s<>\"]+$");
    public static boolean okAddr(String a) { return a != null && OK.matcher(a).matches(); }

    private final Store st;
    private volatile boolean busy = false;
    public Mailer(Store st) { this.st = st; }

    public ObjectNode cfg() {
        try { JsonNode c = J.parse(st.meta("smtp")); return c instanceof ObjectNode o ? o : null; } catch (Exception e) { return null; }
    }
    public boolean ready() {
        ObjectNode c = cfg();
        return c != null && J.t(c, "host") && J.t(c, "from") && (J.t(c, "pass") || !J.t(c, "user"));
    }

    /** "22 Dec 10:30" */
    public static String nowText() { return LocalDateTime.now().format(DateTimeFormatter.ofPattern("d MMM HH:mm", Locale.ENGLISH)); }
    public static String stamp() { return "Sent " + nowText(); }

    /** send one email; throws with a readable message */
    public void send(ObjectNode cfg, String to, String toName, String subject, String text) throws Exception {
        if (!okAddr(to)) throw new Exception("The email address " + (to == null || to.isEmpty() ? "(none)" : to) + " doesn't look right.");
        if (cfg == null || !J.t(cfg, "host") || !J.t(cfg, "from")) throw new Exception("The school's mail account is not set up.");
        int port = (int) J.n(cfg.get("port"), 587);
        boolean secure = cfg.has("secure") && !J.none(cfg.get("secure")) ? J.t(cfg, "secure") : port == 465;
        JavaMailSenderImpl m = new JavaMailSenderImpl();
        m.setHost(J.s(cfg, "host")); m.setPort(port); m.setDefaultEncoding("UTF-8");
        if (J.t(cfg, "user") && J.t(cfg, "pass")) { m.setUsername(J.s(cfg, "user")); m.setPassword(J.s(cfg, "pass")); }
        Properties p = m.getJavaMailProperties();
        p.put("mail.smtp.auth", String.valueOf(J.t(cfg, "user") && J.t(cfg, "pass")));
        p.put("mail.smtp.connectiontimeout", "30000"); p.put("mail.smtp.timeout", "30000"); p.put("mail.smtp.writetimeout", "30000");
        if (secure) { p.put("mail.smtp.ssl.enable", "true"); p.put("mail.smtp.ssl.checkserveridentity", "true"); }
        else p.put("mail.smtp.starttls.enable", "true");
        MimeMessage msg = m.createMimeMessage();
        MimeMessageHelper h = new MimeMessageHelper(msg, false, "UTF-8");
        String from = J.s(cfg, "from"), fromName = J.s(cfg, "fromName");
        h.setFrom(fromName.isEmpty() ? new InternetAddress(from) : new InternetAddress(from, fromName, "UTF-8"));
        h.setTo(toName == null || toName.isEmpty() ? new InternetAddress(to) : new InternetAddress(to, toName, "UTF-8"));
        h.setSubject(subject);
        h.setText(text == null ? "" : text);
        try { m.send(msg); }
        catch (MailAuthenticationException e) { throw new Exception("The mail server refused the user name or password. For Gmail use an app password."); }
        catch (Exception e) {
            Throwable c = e; while (c.getCause() != null && c.getCause() != c) c = c.getCause();
            if (c instanceof AuthenticationFailedException) throw new Exception("The mail server refused the user name or password. For Gmail use an app password.");
            throw new Exception("Couldn't send through the mail server: " + J.clip(String.valueOf(c.getMessage()), 160));
        }
    }

    /** add an email to the outbox (EMAILS); call with the records locked, then save EMAILS and SEQ */
    public void queue(String to, String toName, String addr, String subject, String body, String at, String from) {
        long gen = st.nextSeq("GEN", 1);
        st.arr("EMAILS").insert(0, J.o("id", "EM-" + gen, "to", to, "toName", toName, "addr", addr == null ? "" : addr, "subject", subject, "body", body,
            "at", at, "from", from, "status", ready() && addr != null && !addr.isEmpty() ? "Ready to send" : "In outbox"));
    }

    /** send what is waiting: oldest first, up to 300 in one go, the rest on the next round */
    @Scheduled(fixedDelay = 30_000, initialDelay = 30_000)
    public void flushOutbox() {
        if (busy || !ready()) return;
        busy = true;
        try {
            ObjectNode cfg = cfg();
            for (int round = 0; round < 15; round++) {
                List<ObjectNode> todo = st.locked(() -> {
                    List<ObjectNode> l = new ArrayList<>();
                    List<JsonNode> all = st.list("EMAILS");
                    for (int i = all.size() - 1; i >= 0 && l.size() < 20; i--)
                        if (all.get(i).isObject() && "Ready to send".equals(J.s(all.get(i), "status"))) l.add((ObjectNode) all.get(i).deepCopy());
                    return l;
                });
                if (todo.isEmpty()) break;
                Map<String, String> status = new HashMap<>();
                for (ObjectNode e : todo) {
                    try {
                        if (!okAddr(J.s(e, "addr"))) throw new Exception("no email address on record");
                        send(cfg, J.s(e, "addr"), J.s(e, "toName"), J.s(e, "subject"), J.s(e, "body"));
                        status.put(J.s(e, "id"), stamp());
                    } catch (Exception ex) { status.put(J.s(e, "id"), "Not sent: " + J.clip(String.valueOf(ex.getMessage()), 140)); }
                }
                st.locked(() -> {
                    for (JsonNode e : st.list("EMAILS")) if (e.isObject() && status.containsKey(J.s(e, "id"))) ((ObjectNode) e).put("status", status.get(J.s(e, "id")));
                    st.save("EMAILS");
                });
            }
        } catch (Exception e) { System.err.println("outbox: " + e.getMessage()); }
        finally { busy = false; }
    }
    /** send soon, without waiting (after a save that added emails) */
    public void flushSoon() { Thread.ofVirtual().start(this::flushOutbox); }
}
