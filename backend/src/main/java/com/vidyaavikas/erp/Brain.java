package com.vidyaavikas.erp;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.file.Files;
import java.time.Duration;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Several free writing services, switched automatically (v80). Free services only (Groq, Cerebras, Google Gemini without
 * billing, OpenRouter's free models); each is used only when its key is present: env GROQ_API_KEY etc., a key typed in by the
 * admin (meta "aikeys", never sent to browsers), or a key file in the project folder (groq.key etc., kept out of git).
 *  - every service has its own limits (requests at once, requests a minute); work is spread over every working service;
 *  - a service that answers "too many requests", fails or is too slow rests for a while; the next one takes over;
 *  - every request has a deadline, so the server always answers in time.
 */
@Component
public class Brain {
    record Svc(String id, String name, String kind, String env, String file, int rpm, int par, String base, List<String> models,
               List<Pattern> prefer, List<String> guess, Pattern avoid, boolean freeOnly) {}
    static final Map<String, Svc> SVC = new LinkedHashMap<>();
    static {
        SVC.put("gemini", new Svc("gemini", "Google Gemini", "gemini", "GEMINI_API_KEY", "gemini.key", 12, 4, null, List.of("gemini-flash-lite-latest", "gemini-flash-latest"), List.of(), List.of(), null, false));
        SVC.put("groq", new Svc("groq", "Groq", "openai", "GROQ_API_KEY", "groq.key", 28, 6, "https://api.groq.com/openai/v1", null,
            ps("llama-3\\.3-70b-versatile", "llama-4-maverick", "llama-4-scout", "qwen.*32b", "llama.*70b", "gpt-oss-120b", "gpt-oss-20b"), List.of("llama-3.3-70b-versatile"),
            Pattern.compile("whisper|tts|guard|embed|vision|audio|compound|playai|prompt", Pattern.CASE_INSENSITIVE), false));
        SVC.put("cerebras", new Svc("cerebras", "Cerebras", "openai", "CEREBRAS_API_KEY", "cerebras.key", 28, 6, "https://api.cerebras.ai/v1", null,
            ps("llama-3\\.3-70b", "qwen-3.*235b.*instruct", "llama-4-maverick", "llama-4-scout", "gpt-oss-120b", "qwen-3-32b", "llama3\\.1-8b"), List.of("gpt-oss-120b", "llama-3.3-70b"),
            Pattern.compile("embed|vision|guard", Pattern.CASE_INSENSITIVE), false));
        SVC.put("openrouter", new Svc("openrouter", "OpenRouter (free models)", "openai", "OPENROUTER_API_KEY", "openrouter.key", 16, 3, "https://openrouter.ai/api/v1", null,
            ps("llama-3\\.3-70b.*:free$", "deepseek-chat.*:free$", "qwen.*(72b|235b|instruct).*:free$", "gemma-3-27b.*:free$", "mistral-small.*:free$", ":free$"),
            List.of("meta-llama/llama-3.3-70b-instruct:free"), Pattern.compile("vision|embed|-vl|image", Pattern.CASE_INSENSITIVE), true));
    }
    static List<Pattern> ps(String... s) { return Arrays.stream(s).map(Pattern::compile).toList(); }
    /** fastest first when all are free */
    static final List<String> ORDER = List.of("groq", "cerebras", "gemini", "openrouter");

    static final class State { int inflight, fails, ok; final Deque<Long> sent = new ArrayDeque<>(); long restUntil, lastAt, ms, modelsAt; String last = ""; List<String> models; final Set<String> noJson = new HashSet<>(); }
    private final Map<String, State> ST = new HashMap<>();
    private final Store st;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();

    public Brain(Store st) { this.st = st; ORDER.forEach(id -> ST.put(id, new State())); }

    private JsonNode savedKeys() { try { JsonNode k = J.parse(st.meta("aikeys")); return k.isObject() ? k : J.obj(); } catch (Exception e) { return J.obj(); } }
    String keyOf(String id) {
        Svc s = SVC.get(id);
        String e = System.getenv(s.env());
        if (e != null && !e.trim().isEmpty()) return e.trim();
        String k = J.s(savedKeys(), id);
        if (!k.isEmpty()) return k.trim();
        try { return Files.readString(AppEnv.ROOT.resolve(s.file())).trim(); } catch (Exception ex) { return ""; }
    }
    public List<String> active() { return ORDER.stream().filter(id -> !keyOf(id).isEmpty()).toList(); }
    static long now() { return System.currentTimeMillis(); }

    /* ---------- which model to use on each service (asked once every 6 hours; a sensible guess if that fails) ---------- */
    List<String> modelsOf(String id) {
        Svc s = SVC.get(id); State x = ST.get(id);
        if (s.kind().equals("gemini")) return s.models();
        synchronized (x) { if (x.models != null && now() - x.modelsAt < 6 * 3600_000L) return x.models; }
        List<String> ids = new ArrayList<>();
        try {
            HttpRequest r = HttpRequest.newBuilder(URI.create(s.base() + "/models")).timeout(Duration.ofSeconds(6)).header("Authorization", "Bearer " + keyOf(id)).GET().build();
            JsonNode j = J.parse(http.send(r, HttpResponse.BodyHandlers.ofString()).body());
            JsonNode list = j.has("data") ? j.get("data") : j.get("models");
            for (JsonNode m : J.items(list)) { String v = J.t(m, "id") ? J.s(m, "id") : J.s(m, "name"); if (!v.isEmpty()) ids.add(v); }
        } catch (Exception ignored) {}
        ids.removeIf(v -> s.avoid().matcher(v).find() || (s.freeOnly() && !v.endsWith(":free")));
        List<String> pick = new ArrayList<>();
        for (Pattern re : s.prefer()) for (String v : ids) if (re.matcher(v).find() && !pick.contains(v)) pick.add(v);
        List<String> m = (pick.isEmpty() ? ids.isEmpty() ? s.guess() : ids : pick);
        m = new ArrayList<>(m.subList(0, Math.min(3, m.size())));
        synchronized (x) { x.models = m; x.modelsAt = now(); }
        return m;
    }

    static class CallError extends Exception { final int status; final String retry; final boolean timeout;
        CallError(String m, int status, String retry, boolean timeout) { super(m); this.status = status; this.retry = retry; this.timeout = timeout; } }

    static JsonNode parse(String out) throws Exception {
        String t = out.trim().replaceAll("^```(?:json)?\\s*|\\s*```$", "");
        try { return J.parse(t); }
        catch (Exception e) {
            var m = Pattern.compile("\\{[\\s\\S]*\\}").matcher(t);
            if (m.find()) return J.parse(m.group());
            throw new Exception("the answer was not JSON");
        }
    }
    JsonNode callOne(String id, String model, String system, String text, int maxTokens, long timeout, double temperature) throws Exception {
        Svc s = SVC.get(id); String key = keyOf(id); State x = ST.get(id);
        HttpResponse<String> r;
        try {
            if (s.kind().equals("gemini")) {
                ObjectNode body = J.o("systemInstruction", J.o("parts", J.arr().add(J.o("text", system))),
                    "contents", J.arr().add(J.o("role", "user", "parts", J.arr().add(J.o("text", text)))),
                    "generationConfig", J.o("temperature", temperature, "maxOutputTokens", maxTokens, "responseMimeType", "application/json"));
                HttpRequest q = HttpRequest.newBuilder(URI.create("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent"))
                    .timeout(Duration.ofMillis(timeout)).header("Content-Type", "application/json").header("x-goog-api-key", key)
                    .POST(HttpRequest.BodyPublishers.ofString(J.str(body))).build();
                r = http.send(q, HttpResponse.BodyHandlers.ofString());
                JsonNode j; try { j = J.parse(r.body()); } catch (Exception e) { j = J.obj(); }
                if (r.statusCode() / 100 != 2) throw new CallError(r.statusCode() + " " + J.clip(J.s(j.path("error"), "message"), 100), r.statusCode(), r.headers().firstValue("retry-after").orElse(null), false);
                JsonNode c = J.items(j.get("candidates")).stream().findFirst().orElse(null);
                StringBuilder out = new StringBuilder();
                if (c != null) for (JsonNode p : J.items(c.path("content").get("parts"))) out.append(J.s(p, "text"));
                if (out.toString().trim().isEmpty()) throw new Exception("empty answer");
                return parse(out.toString());
            }
            ObjectNode body = J.o("model", model, "messages", J.arr().add(J.o("role", "system", "content", system)).add(J.o("role", "user", "content", text)),
                "temperature", temperature, "max_tokens", maxTokens);
            boolean json; synchronized (x) { json = !x.noJson.contains(model); }
            if (json) body.set("response_format", J.o("type", "json_object"));
            HttpRequest.Builder q = HttpRequest.newBuilder(URI.create(s.base() + "/chat/completions")).timeout(Duration.ofMillis(timeout))
                .header("Content-Type", "application/json").header("Authorization", "Bearer " + key);
            if (id.equals("openrouter")) q.header("HTTP-Referer", "https://school-erp.local").header("X-Title", "School ERP");
            r = http.send(q.POST(HttpRequest.BodyPublishers.ofString(J.str(body))).build(), HttpResponse.BodyHandlers.ofString());
            JsonNode j; try { j = J.parse(r.body()); } catch (Exception e) { j = J.obj(); }
            if (r.statusCode() / 100 != 2) {
                JsonNode er = j.get("error");
                String msg = J.clip(er != null && er.isObject() ? J.s(er, "message") : er != null ? J.s(er) : J.s(j, "message"), 120);
                /* a model that does not take the JSON setting: ask once more without it */
                if (r.statusCode() == 400 && json && msg.matches("(?is).*(response_format|json).*")) { synchronized (x) { x.noJson.add(model); } return callOne(id, model, system, text, maxTokens, timeout, temperature); }
                throw new CallError(r.statusCode() + " " + msg, r.statusCode(), r.headers().firstValue("retry-after").orElse(null), false);
            }
            String out = J.s(J.items(j.get("choices")).stream().findFirst().orElse(J.obj()).path("message"), "content");
            if (out.trim().isEmpty()) throw new Exception("empty answer");
            return parse(out);
        } catch (HttpTimeoutException e) { throw new CallError("timed out", 0, null, true); }
    }

    /* ---------- limits, rest and choosing a service ---------- */
    private int rpmLeft(String id) { State x = ST.get(id); long t = now(); while (!x.sent.isEmpty() && t - x.sent.peekFirst() > 60000) x.sent.pollFirst(); return SVC.get(id).rpm() - x.sent.size(); }
    private boolean usable(String id) { State x = ST.get(id); return !keyOf(id).isEmpty() && x.restUntil <= now() && x.inflight < SVC.get(id).par() && rpmLeft(id) > 0; }
    private void rest(String id, CallError e) {
        State x = ST.get(id); int s = e == null ? 0 : e.status; long ms;
        if (s == 429) { double ra = e.retry == null ? Double.NaN : parseD(e.retry); ms = !Double.isNaN(ra) && ra > 0 ? (long) Math.min(ra * 1000, 600000) : (long) Math.min(60000 * Math.pow(2, Math.min(x.fails, 3)), 480000); }
        else if (s == 401 || s == 403) ms = 30 * 60000;
        else if (s == 404) ms = 5 * 60000;
        else ms = (long) Math.min(8000 * Math.pow(2, Math.min(x.fails, 3)), 120000);
        x.restUntil = now() + ms;
    }
    static double parseD(String s) { try { return Double.parseDouble(s.trim()); } catch (Exception e) { return Double.NaN; } }
    private synchronized String pick(Set<String> skip) {
        return ORDER.stream().filter(id -> !skip.contains(id) && usable(id)).min(Comparator
            .comparingDouble((String id) -> (double) ST.get(id).inflight / SVC.get(id).par())
            .thenComparingInt(id -> ST.get(id).fails).thenComparingInt(ORDER::indexOf)).orElse(null);
    }
    private String waitFor(Set<String> skip, long deadline) throws InterruptedException {
        for (;;) {
            String id = pick(skip);
            if (id != null) return id;
            if (now() + 400 > deadline) return null;
            if (ORDER.stream().noneMatch(x -> !keyOf(x).isEmpty() && !skip.contains(x))) return null;
            Thread.sleep(300);
        }
    }

    public record Answer(JsonNode data, String svc, String model, String err) {}
    /** ask for JSON: tries services one after another until one answers or the deadline comes */
    public Answer askJSON(String system, String text, int maxTokens, long deadline, double temperature, String tag) {
        if (active().isEmpty()) return new Answer(null, null, null, "nokey");
        Map<String, Integer> tries = new HashMap<>();
        Set<String> tried = new HashSet<>();
        String last = "";
        try {
            while (now() < deadline - 1500) {
                String id = waitFor(tried, deadline - 1500);
                if (id == null) break;
                if (tries.merge(id, 1, Integer::sum) >= 2) tried.add(id);
                State x = ST.get(id);
                synchronized (this) { x.inflight++; x.sent.add(now()); }
                long t0 = now();
                List<String> models;
                try { models = modelsOf(id); } catch (Exception e) { models = SVC.get(id).guess().isEmpty() ? SVC.get(id).models() : SVC.get(id).guess(); }
                Answer done = null;
                for (String model : models) {
                    long left = deadline - now() - 500;
                    if (left < 2500) break;
                    try { done = new Answer(callOne(id, model, system, text, maxTokens, Math.min(14000, left), temperature), id, model, null); break; }
                    catch (Exception e) {
                        last = SVC.get(id).name() + ": " + e.getMessage(); x.last = String.valueOf(e.getMessage()); x.lastAt = now();
                        System.err.println("[" + tag + "] " + id + " " + model + " not used (" + e.getMessage() + ")");
                        if (e instanceof CallError ce && (ce.status == 429 || ce.status == 401 || ce.status == 403 || ce.timeout)) { x.fails++; rest(id, ce); break; }
                    }
                }
                synchronized (this) { x.inflight--; }
                if (done != null) { x.ok++; x.fails = 0; x.ms = x.ms != 0 ? Math.round(x.ms * .7 + (now() - t0) * .3) : now() - t0; return done; }
                if (x.restUntil <= now()) { x.fails++; rest(id, null); }
            }
        } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        return new Answer(null, null, null, last.isEmpty() ? "busy" : last);
    }

    public ArrayNode status() {
        ArrayNode out = J.arr();
        JsonNode saved = savedKeys();
        for (String id : ORDER) {
            Svc s = SVC.get(id); State x = ST.get(id); String k = keyOf(id);
            String from = k.isEmpty() ? "" : System.getenv(s.env()) != null && !System.getenv(s.env()).trim().isEmpty() ? "server setting" : J.t(saved, id) ? "typed in" : "key file";
            List<String> models = x.models != null ? x.models : s.models();
            out.add(J.o("id", id, "name", s.name(), "hasKey", !k.isEmpty(), "keyFrom", from, "resting", x.restUntil > now() ? (long) Math.ceil((x.restUntil - now()) / 1000.0) : 0,
                "ok", x.ok, "fails", x.fails, "last", x.last, "lastAt", x.lastAt, "ms", x.ms, "models", models == null ? J.M.nullNode() : J.strings(models), "rpm", s.rpm()));
        }
        return out;
    }
    public ArrayNode services() {
        ArrayNode a = J.arr();
        for (String id : ORDER) { Svc s = SVC.get(id); a.add(J.o("id", id, "name", s.name(), "env", s.env(), "file", s.file())); }
        return a;
    }
    public boolean known(String id) { return SVC.containsKey(id); }
    public void setKey(String id, String key) {
        ObjectNode all = (ObjectNode) savedKeys().deepCopy();
        if (key != null && !key.isEmpty()) all.put(id, J.clip(key.trim(), 300)); else all.remove(id);
        st.setSharedMeta("aikeys", J.str(all));
        State x = ST.get(id); x.restUntil = 0; x.fails = 0; x.models = null; x.last = "";
    }
    public ObjectNode test(String id) {
        if (keyOf(id).isEmpty()) return J.o("ok", false, "msg", "No key");
        State x = ST.get(id); x.restUntil = 0; x.models = null;
        long t0 = now();
        try {
            List<String> ms = modelsOf(id);
            JsonNode d = callOne(id, ms.get(0), "Reply with JSON only: {\"ok\":true}", "Say ok.", 30, 15000, 0);
            x.ok++;
            return J.o("ok", d != null, "msg", "Working · " + ms.get(0) + " · " + (now() - t0) + " ms");
        } catch (Exception e) { x.last = String.valueOf(e.getMessage()); return J.o("ok", false, "msg", String.valueOf(e.getMessage())); }
    }
}
