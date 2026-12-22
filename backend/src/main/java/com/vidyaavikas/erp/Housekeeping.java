package com.vidyaavikas.erp;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tools.jackson.databind.node.ObjectNode;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

/** Every hour: keep the gate register, empty the bin and old backups after the set days, and make the daily backup. */
@Component
public class Housekeeping {
    private final Store st;
    private final Gate gate;
    private final History hist;
    public Housekeeping(Store st, Gate gate, History hist) { this.st = st; this.gate = gate; this.hist = hist; }

    public static Path backups() { return AppEnv.DATA.resolve("backups"); }

    public String makeBackup() throws Exception {
        Files.createDirectories(backups());
        String f = "erp-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd-HHmmss")) + ".db";
        st.db.execute("VACUUM INTO '" + backups().resolve(f).toString().replace("'", "''") + "'");
        return f;
    }
    public record Backup(String file, long size, long at) {}
    public static List<Backup> list() {
        List<Backup> out = new ArrayList<>();
        try (Stream<Path> s = Files.list(backups())) {
            s.filter(p -> p.getFileName().toString().matches("^erp-[\\d-]+\\.db$")).forEach(p -> {
                try { out.add(new Backup(p.getFileName().toString(), Files.size(p), Files.getLastModifiedTime(p).toMillis())); } catch (Exception ignored) {}
            });
        } catch (Exception ignored) {}
        out.sort(Comparator.comparingLong(Backup::at).reversed());
        return out;
    }

    @Scheduled(fixedRate = 3600_000, initialDelay = 20_000)
    public void housekeep() {
        if (AppEnv.MULTI) return;
        try { st.locked(gate::archive); } catch (Exception e) { System.err.println("gate register: " + e.getMessage()); }
        ObjectNode S = st.sys();
        long day = 86400_000L, now = System.currentTimeMillis();
        int binDays = (int) Math.max(1, J.n(S.get("binDays"), 30)), bakDays = (int) Math.max(1, J.n(S.get("bakDays"), 30));
        try {
            int n = st.db.update("DELETE FROM bin WHERE at<?", now - binDays * day);
            if (n > 0) hist.server("security", "Deleted items", "Emptied " + n + " item(s) older than " + (int) J.n(S.get("binDays"), 30) + " days from the bin", "Server");
        } catch (Exception ignored) {}
        List<Backup> files = new ArrayList<>(list());
        boolean auto = !(S.has("autoBak") && S.get("autoBak").isBoolean() && !S.get("autoBak").booleanValue());
        if (auto && (files.isEmpty() || now - files.get(0).at() > day)) {
            try { String f = makeBackup(); files.add(0, new Backup(f, 0, now)); hist.server("security", "Backup", "Made the daily backup " + f, "Server"); }
            catch (Exception e) { System.err.println("backup: " + e.getMessage()); }
        }
        List<Backup> old = files.stream().skip(3).filter(x -> now - x.at() > bakDays * day).toList();
        old.forEach(x -> { try { Files.deleteIfExists(backups().resolve(x.file())); } catch (Exception ignored) {} });
        if (!old.isEmpty()) hist.server("security", "Backup", "Deleted " + old.size() + " backup(s) older than " + (int) J.n(S.get("bakDays"), 30) + " days (the newest 3 are always kept)", "Server");
    }
}
