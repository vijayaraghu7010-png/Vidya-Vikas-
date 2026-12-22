package com.vidyaavikas.erp;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import javax.sql.DataSource;
import java.nio.file.Files;
import java.nio.file.Path;

/** The SQLite data file: data/erp.db, the same file and tables the Node server used. */
@Configuration
public class DbConfig {
    public static Path dbFile() { return AppEnv.DATA.resolve("erp.db"); }

    @Bean
    public DataSource dataSource() throws Exception {
        Path f = dbFile();
        if (AppEnv.RESET) {
            for (String x : new String[]{"", "-wal", "-shm"}) Files.deleteIfExists(Path.of(f + x));
            System.out.println("Data reset.");
        }
        HikariConfig c = new HikariConfig();
        c.setJdbcUrl("jdbc:sqlite:" + f.toString().replace('\\', '/'));
        c.setMaximumPoolSize(4);
        c.setConnectionInitSql("PRAGMA busy_timeout=5000");
        c.setPoolName("erp-db");
        HikariDataSource ds = new HikariDataSource(c);
        try (var con = ds.getConnection(); var st = con.createStatement()) {
            st.execute("PRAGMA journal_mode=WAL");
            for (String sql : new String[]{
                "CREATE TABLE IF NOT EXISTS store(name TEXT PRIMARY KEY,json TEXT NOT NULL,rev INTEGER NOT NULL)",
                "CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT)",
                "CREATE TABLE IF NOT EXISTS passwords(uid TEXT PRIMARY KEY,salt TEXT NOT NULL,hash TEXT NOT NULL,changed TEXT)",
                "CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT NOT NULL,role TEXT NOT NULL,okey TEXT,parent INTEGER,created INTEGER,seen INTEGER)",
                "CREATE TABLE IF NOT EXISTS uploads(id TEXT PRIMARY KEY,name TEXT,type TEXT,size INTEGER,data BLOB,uid TEXT,at TEXT)",
                "CREATE TABLE IF NOT EXISTS bin(id INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER NOT NULL,coll TEXT NOT NULL,k TEXT,label TEXT,item TEXT NOT NULL,uid TEXT,name TEXT)",
                "CREATE TABLE IF NOT EXISTS gate_reports(month TEXT PRIMARY KEY,made TEXT,count INTEGER,rows TEXT NOT NULL)",
                "CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER NOT NULL,uid TEXT,name TEXT,role TEXT,kind TEXT,area TEXT,text TEXT,detail TEXT,ip TEXT)",
                "CREATE TABLE IF NOT EXISTS sms_out(id INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER NOT NULL,day TEXT NOT NULL,to_num TEXT NOT NULL,name TEXT,text TEXT NOT NULL,kind TEXT,ref TEXT,device TEXT,gwid TEXT,state TEXT NOT NULL,err TEXT,tries INTEGER DEFAULT 0,upd INTEGER)",
                "CREATE TABLE IF NOT EXISTS voice(id TEXT PRIMARY KEY,at INTEGER NOT NULL,from_uid TEXT NOT NULL,to_uid TEXT NOT NULL,dur REAL,type TEXT,size INTEGER,data BLOB,heard INTEGER)",
                "CREATE INDEX IF NOT EXISTS voice_to ON voice(to_uid,heard)",
                "CREATE INDEX IF NOT EXISTS voice_from ON voice(from_uid)",
                "CREATE TABLE IF NOT EXISTS qpbook(id TEXT PRIMARY KEY,at INTEGER,by TEXT,board TEXT,grade TEXT,sub TEXT,term TEXT,name TEXT,pages INTEGER,chars INTEGER,text TEXT)",
                "CREATE INDEX IF NOT EXISTS qpbook_k ON qpbook(board,grade,sub)"}) st.execute(sql);
        }
        return ds;
    }
}
