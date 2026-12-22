package com.vidyaavikas.erp;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;
import tools.jackson.databind.util.RawValue;

import java.util.*;

/** What a login receives: every record, cut down by the rules to what this login may see. */
@Component
public class Views {
    private final Store st;
    public Views(Store st) { this.st = st; }

    /** {name: value} as JSON text, made by the rules */
    public String stateFor(Sess s, Collection<String> names) { return st.rules.state(names, s.json()); }
    /** put the state into an answer without reading it again */
    public ObjectNode withState(ObjectNode o, String field, Sess s, Collection<String> names) { o.putRawValue(field, new RawValue(stateFor(s, names))); return o; }

    /** class rank is worked out here, so a family never receives other children's marks */
    public ObjectNode extrasFor(Sess s) {
        if (!s.family()) return J.obj();
        JsonNode me = J.find(st.get("STUDENTS"), "id", s.uid());
        if (me == null) return J.obj();
        List<JsonNode> all = st.list("STUDENTS");
        JsonNode M = st.get("MARKS");
        ObjectNode ranks = J.obj(), sizes = J.obj();
        for (JsonNode k : all) {
            if (!J.s(k, "fam").equals(J.s(me, "fam"))) continue;
            List<JsonNode> cls = new ArrayList<>(all.stream().filter(x -> J.s(x, "cls").equals(J.s(k, "cls"))).toList());
            Map<String, Double> score = new HashMap<>();
            cls.forEach(x -> score.put(J.s(x, "id"), t1(M, J.s(x, "id"))));
            cls.sort((a, b) -> Double.compare(score.get(J.s(b, "id")), score.get(J.s(a, "id"))));
            int i = 0;
            for (; i < cls.size(); i++) if (J.s(cls.get(i), "id").equals(J.s(k, "id"))) break;
            ranks.put(J.s(k, "id"), i + 1);
            sizes.put(J.s(k, "id"), cls.size());
        }
        return J.o("ranks", ranks, "sizes", sizes);
    }
    private static double t1(JsonNode M, String id) {
        JsonNode m = M == null ? null : M.get(id);
        if (m == null) return 0;
        JsonNode ut1 = m.get("UT1"), hy = m.get("HY");
        if (ut1 == null || !ut1.isObject() || ut1.isEmpty()) return 0;
        double sum = 0;
        for (String x : ut1.propertyNames()) sum += J.n(ut1.get(x), 0) + (hy == null ? 0 : J.n(hy.get(x), 0));
        return sum / ut1.size();
    }
}
