package com.vidyaavikas.erp;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.time.Duration;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Grammar correction for teacher notes (student feedback), and the Tamil version of a note, using the Google key
 * (GEMINI_API_KEY or gemini.key). Without a key, or if it can't be reached, a built-in fixer tidies spacing, capitals,
 * punctuation and common misspellings, so the button always works.
 */
@Component
public class Grammar {
    static final List<String> MODELS;
    static {
        List<String> m = new ArrayList<>();
        if (System.getenv("GEMINI_MODEL") != null) m.add(System.getenv("GEMINI_MODEL"));
        m.addAll(List.of("gemini-flash-lite-latest", "gemini-3.5-flash", "gemini-flash-latest"));
        MODELS = m;
    }
    static final String SYSTEM = """
        You correct the grammar, spelling and punctuation of short notes that a school class teacher writes about a student. The parents will read the note.
        Keep the teacher's meaning, tone, facts and names exactly. Do not add praise, advice or new details, and do not remove any point.
        Use simple, polite Indian English with British spelling (behaviour, colour, practise). Keep it about the same length.
        Reply with only the corrected note: no title, no quotes, no explanation.""";
    static final String TAMIL = """
        Translate this note from a school class teacher about a student into simple, natural Tamil that parents in Tamil Nadu read easily.
        Keep the meaning, tone, names and numbers exactly. Keep school words parents commonly use in English (like homework, test, marks) in Tamil script or as they are, whichever is more natural.
        Reply with only the Tamil translation: no title, no quotes, no English, no explanation.""";
    static final Map<String, String> WORDS = new HashMap<>();
    static {
        String[] w = {"dont", "don't", "doesnt", "doesn't", "didnt", "didn't", "cant", "can't", "wont", "won't", "isnt", "isn't", "wasnt", "wasn't", "arent", "aren't", "werent", "weren't",
            "hasnt", "hasn't", "havent", "haven't", "shouldnt", "shouldn't", "couldnt", "couldn't", "wouldnt", "wouldn't", "im", "I'm", "ive", "I've",
            "alot", "a lot", "teh", "the", "recieve", "receive", "recieved", "received", "becuase", "because", "beacuse", "because", "bcoz", "because", "bcz", "because",
            "beleive", "believe", "untill", "until", "occured", "occurred", "seperate", "separate", "wich", "which", "thier", "their", "studnet", "student",
            "homwork", "homework", "homewrok", "homework", "intrest", "interest", "intrested", "interested", "concentraion", "concentration",
            "behavior", "behaviour", "improvment", "improvement", "imporve", "improve", "improove", "improve", "excellant", "excellent",
            "regulary", "regularly", "definately", "definitely", "tommorow", "tomorrow", "tomorow", "tomorrow", "writting", "writing", "freind", "friend", "freinds", "friends",
            "classwrok", "classwork", "carefull", "careful", "successfull", "successful", "responsibilty", "responsibility", "u", "you", "ur", "your", "pls", "please", "plz", "please"};
        for (int i = 0; i < w.length; i += 2) WORDS.put(w[i], w[i + 1]);
    }
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();

    static String apiKey() {
        String e = System.getenv("GEMINI_API_KEY");
        if (e != null && !e.trim().isEmpty()) return e.trim();
        try { return Files.readString(AppEnv.ROOT.resolve("gemini.key")).trim(); } catch (Exception x) { return ""; }
    }
    static String rep(String s, String re, java.util.function.Function<Matcher, String> f) {
        Matcher m = Pattern.compile(re).matcher(s);
        StringBuilder sb = new StringBuilder();
        while (m.find()) m.appendReplacement(sb, Matcher.quoteReplacement(f.apply(m)));
        m.appendTail(sb);
        return sb.toString();
    }
    /** built-in fixer: always available, never changes meaning */
    public static String basicFix(String text) {
        String t = (text == null ? "" : text).replace("\r", "").replaceAll("[ \\t]+", " ").replaceAll(" *\\n *", "\n").trim();
        if (t.isEmpty()) return "";
        t = rep(t, "\\b([A-Za-z]+)\\b", m -> { String w = m.group(1), r = WORDS.get(w.toLowerCase()); if (r == null) return w;
            return Character.isUpperCase(w.charAt(0)) && w.length() > 1 ? Character.toUpperCase(r.charAt(0)) + r.substring(1) : r; });
        t = t.replaceAll("\\bi\\b", "I");
        t = t.replaceAll(" +([,.;:!?])", "$1");
        t = t.replaceAll("([,;:!?])(?=[A-Za-z])", "$1 ");
        t = t.replaceAll("([a-z]{2})([.!?])(?=[A-Za-z])", "$1$2 ");
        t = rep(t, "(?i)\\b(he|she|it) (don't|do not)\\b", m -> m.group(1) + (m.group(2).equalsIgnoreCase("do not") ? " does not" : " doesn't"));
        t = t.replaceAll("([.!?]){2,}", "$1").replaceAll(",{2,}", ",");
        t = rep(t, "(^|[.!?]\\s+|\\n)([a-z])", m -> m.group(1) + m.group(2).toUpperCase());
        if (!t.matches("(?s).*[.!?]$")) t += ".";
        return t;
    }
    record Out(String out, String model) {}
    private Out gemini(String system, String text, String tag) {
        String key = apiKey();
        if (key.isEmpty()) return new Out("", null);
        for (String model : MODELS) {
            try {
                ObjectNode body = J.o("systemInstruction", J.o("parts", J.arr().add(J.o("text", system))), "contents", J.arr().add(J.o("role", "user", "parts", J.arr().add(J.o("text", text)))),
                    "generationConfig", J.o("temperature", 0.2, "maxOutputTokens", 4096));
                HttpRequest r = HttpRequest.newBuilder(URI.create("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent"))
                    .timeout(Duration.ofSeconds(15)).header("Content-Type", "application/json").header("x-goog-api-key", key).POST(HttpRequest.BodyPublishers.ofString(J.str(body))).build();
                HttpResponse<String> res = http.send(r, HttpResponse.BodyHandlers.ofString());
                JsonNode j; try { j = J.parse(res.body()); } catch (Exception e) { j = J.obj(); }
                if (res.statusCode() / 100 != 2) throw new Exception("status " + res.statusCode() + ": " + J.clip(J.s(j.path("error"), "message"), 120));
                JsonNode c = J.items(j.get("candidates")).stream().findFirst().orElse(null);
                StringBuilder out = new StringBuilder();
                if (c != null && !J.s(c, "finishReason").equals("SAFETY")) for (JsonNode p : J.items(c.path("content").get("parts"))) out.append(J.s(p, "text"));
                String o = out.toString().trim();
                if (!o.isEmpty()) return new Out(o.replaceAll("^[\"“]|[\"”]$", "").trim(), model);
                break;
            } catch (Exception e) { System.err.println("[" + tag + "] " + model + " not used (" + e.getMessage() + ")"); }
        }
        return new Out("", null);
    }
    public ObjectNode correct(String text) {
        String src = J.clip(text == null ? "" : text, 2000).trim();
        if (src.isEmpty()) return J.o("text", "", "ai", false);
        Out g = gemini(SYSTEM, src, "grammar");
        if (!g.out().isEmpty()) return J.o("text", g.out(), "ai", true, "model", g.model());
        return J.o("text", basicFix(src), "ai", false);
    }
    public String toTamil(String text) {
        String src = J.clip(text == null ? "" : text, 2000).trim();
        if (src.isEmpty()) return "";
        return gemini(TAMIL, src, "tamil").out();
    }
}
