package com.vidyaavikas.erp;

import tools.jackson.databind.node.ObjectNode;

/** A login: role is director, principal, teacher, office or student (a family login; parent=true for the parent). */
public record Sess(String token, String uid, String role, String okey, boolean parent) {
    public boolean is(String r) { return role.equals(r); }
    public boolean family() { return role.equals("student"); }
    public boolean admin() { return role.equals("office") && "admin".equals(okey); }
    /** the key used for passwords and locks: a family login has two (parent and student) */
    public String key() { return family() ? uid + (parent ? ":parent" : ":student") : uid; }
    /** the same object the rules receive as sess */
    public ObjectNode node() { return J.o("token", token, "uid", uid, "role", role, "okey", okey, "parent", parent); }
    public String json() { return J.str(node()); }
}
