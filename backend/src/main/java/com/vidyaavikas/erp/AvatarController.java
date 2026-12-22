package com.vidyaavikas.erp;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Each login's own profile photo (the round picture at the top of the menu and on My profile).
 * Kept on the server, in the shared settings, so it shows on every phone and computer the person uses.
 * The phone shrinks it to a 256 x 256 JPEG before sending, so each one is small.
 */
@RestController
public class AvatarController {
    private final Store st;
    private final History hist;
    public AvatarController(Store st, History hist) { this.st = st; this.hist = hist; }

    static final int MAX = 120_000;   /* characters of the data: URL (about 90 KB of picture) */
    static String key(Sess s) { return "avatar:" + s.key(); }

    @GetMapping("/api/avatar")
    public void get(@RequestAttribute("sess") Sess sess, HttpServletResponse res) {
        String v = st.meta(key(sess));
        JsonNode j = v == null || v.isEmpty() ? null : J.parse(v);
        Api.ok(res, j == null || !j.isObject() ? J.o("data", null) : (ObjectNode) j);
    }

    @PostMapping("/api/avatar")
    public void set(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        ObjectNode b = Api.body(req, 256 * 1024);
        String data = J.s(b, "data");
        if (!data.matches("^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$") || data.length() > MAX)
            throw Api.err(400, "Choose a photo (JPG or PNG).");
        ObjectNode o = J.o("data", data, "at", J.iso());
        st.setSharedMeta(key(sess), J.str(o));
        hist.add(sess, "change", "Profile", "Changed own profile photo", null, Api.ip(req));
        Api.ok(res, o);
    }

    @PostMapping("/api/avatar/remove")
    public void remove(@RequestAttribute("sess") Sess sess, HttpServletRequest req, HttpServletResponse res) {
        st.setSharedMeta(key(sess), "");
        hist.add(sess, "change", "Profile", "Removed own profile photo", null, Api.ip(req));
        Api.ok(res, J.o("data", null));
    }
}
