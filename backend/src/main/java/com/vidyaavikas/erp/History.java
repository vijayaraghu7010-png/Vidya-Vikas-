package com.vidyaavikas.erp;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

import java.util.Map;
import java.util.Set;

/**
 * History: who did what, and when. Written by the server only, so it can't be edited from a browser.
 * The director and the admin read it in History.
 */
@Component
public class History {
    public static final Set<String> QUIET = Set.of("SEQ", "READ_BY", "CERT_SEQ", "AUDIT", "MSG_LOG", "EMAILS");
    public static final Map<String, String> AREA = Map.ofEntries(
        e("TEACHERS", "Staff"), e("OFFICE", "Staff"), e("STUDENTS", "Students"), e("BOARDS", "Boards"), e("GRID", "Timetable"), e("ASSIGN", "Subject allotment"),
        e("SUBS", "Substitution"), e("SUBS_AUTO", "Substitution"), e("STAFF_TODAY", "Staff attendance"), e("TODAY_REG", "Attendance FN"), e("TODAY_REG_AN", "Attendance AN"),
        e("HOMEWORK", "Homework"), e("DIARY", "Class diary"), e("SYLLABUS", "Syllabus"), e("EXAMS", "Exams"), e("MARKS", "Marks"), e("LOCK", "Marks lock"),
        e("REMARKS", "Report card remarks"), e("PUBLISHED", "Results"), e("CONCESSIONS", "Fee concessions"), e("PAYMENTS", "Fee payments"), e("PREV_DUES", "Arrears"),
        e("REMINDERS", "Fee reminders"), e("AUTOPAY", "Autopay"), e("EXPENSES", "Expenses"), e("FUNNEL", "Admissions"), e("SEATS", "Admissions"), e("ENQUIRIES", "Enquiries"),
        e("APPLICATIONS", "Applications"), e("CERTS", "Certificates"), e("WINS", "Victory posts"), e("ACHIEVE", "Sports achievements"), e("FEEDBACK", "Student feedback"),
        e("ASSESS", "Student records"), e("SECTIONS", "Classes and sections"), e("PROMO", "Year-end promotion"), e("PTM_ATT", "Parent meeting attendance"), e("ALUMNI", "Alumni"),
        e("OD_FORMS", "On-duty forms"), e("TC_REQ", "Transfer certificates"), e("NOTICES", "Circulars"), e("AUTO_RULES", "Auto messages"), e("EVENTS", "Events"),
        e("CONSENT", "Consent forms"), e("PTM", "Parent meetings"), e("PTM_MEET", "Parent meetings"), e("CHATS", "Parent chat"), e("ROUTES", "Transport"), e("BOARDED", "Bus boarding"),
        e("VISITORS", "Gate visitors"), e("EARLY", "Early leave"), e("HANDOVERS", "Child pickup"), e("HEALTH", "Health"), e("INCIDENTS", "Incidents"), e("COUNSEL", "Counselling"),
        e("LEAVE_BAL", "Leave"), e("LEAVE_HISTORY", "Leave"), e("ROSTER", "Duty roster"), e("BOOKS", "Library"), e("ISSUES", "Library"), e("STOCK", "Stores"), e("PURCHASES", "Purchases"),
        e("TICKETS", "Help desk"), e("BOOKINGS", "Room booking"), e("HOSTEL", "Hostel"), e("APPROVALS", "Approvals"), e("MODULES", "Settings"), e("CHECKLIST", "Checklist"),
        e("ASSEMBLY", "Assembly"), e("CAL", "Calendar"), e("QP", "Question papers"), e("QPAPERS", "Question papers"), e("QEXAMS", "Exam names"), e("MEETINGS", "Meetings"),
        e("DATAREQ", "Data requests"), e("EXAM_TT", "Exam timetable"), e("WORK_HANDOVERS", "Work handover"), e("OTHER_WORKS", "Other works"), e("OBSERVATIONS", "Observation"),
        e("WORKERS", "Support staff"), e("SATT", "Staff attendance"), e("SATT_MONTH", "Staff attendance"), e("PAYRUNS", "Salary"), e("PAYPLAN", "Salary plan"),
        e("DIR_TASKS", "Director tasks"), e("TBILLS", "Transport bills"), e("FEE_PLAN", "Fee structure"), e("SYS", "System settings"), e("OLDDATA", "Old records"), e("HSTL", "Hostel"),
        e("GATELOG", "Gate register"), e("GATE_REPORTS", "Gate register"), e("TEAMS", "Teams"), e("SPORT_ITEMS", "Sports items"), e("SIGNS", "Principal's signature"),
        e("SBILLS", "Sports bills"), e("BUS_PAPERS", "Bus papers"), e("VOUCHERS", "Transport vouchers"), e("MESS", "Mess"), e("FEE_REMIND_LOG", "Fee reminders"),
        e("MAIL_SETUP", "Settings"), e("MSG_LOG", "Messages"), e("EMAILS", "Email"));
    private static Map.Entry<String, String> e(String k, String v) { return Map.entry(k, v); }
    public static String area(String name) { return AREA.getOrDefault(name, name.toLowerCase().replace('_', ' ')); }

    private final Store st;
    private final Auth auth;
    public History(Store st, Auth auth) { this.st = st; this.auth = auth; }

    public void add(Sess s, String kind, String area, String text, JsonNode detail, String ip) { add(s, kind, area, text, detail, ip, null); }
    public void add(Sess s, String kind, String area, String text, JsonNode detail, String ip, String nameOverride) {
        try {
            String name = nameOverride != null ? nameOverride : s != null ? J.s(auth.whoAmI(s), "name") : "";
            st.db.update("INSERT INTO history(at,uid,name,role,kind,area,text,detail,ip) VALUES(?,?,?,?,?,?,?,?,?)",
                System.currentTimeMillis(), s != null ? s.uid() : "", name, Auth.roleOf(s), kind, area == null ? "" : area,
                J.clip(text == null ? "" : text, 600), detail != null ? J.clip(J.str(detail), 4000) : "", ip == null ? "" : ip);
        } catch (Exception ex) { System.err.println("history: " + ex.getMessage()); }
    }
    /** a line written by the server itself (no login) */
    public void server(String kind, String area, String text, String who) { add(null, kind, area, text, null, "server", who); }
}
