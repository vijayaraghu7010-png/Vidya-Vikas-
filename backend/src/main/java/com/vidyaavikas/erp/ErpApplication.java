package com.vidyaavikas.erp;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.TimeZone;

/* =====================================================================
   Vidyaa Vikas ERP · backend server, Spring Boot (v86, 22 Dec 2026)
   Replaces the Node server (server/server.js) with the same API, so every page works as before.
   Run:  java -jar backend/target/vidyaa-vikas-erp.jar              (this computer only, port 8090)
         java -jar backend/target/vidyaa-vikas-erp.jar --lan        (also phones on the same Wi-Fi)
         java -jar backend/target/vidyaa-vikas-erp.jar --reset      (delete all data and start again)
         java -jar backend/target/vidyaa-vikas-erp.jar --data=DIR   (keep the data file in another folder, e.g. for tests)
         java -jar backend/target/vidyaa-vikas-erp.jar --port=8092  (another port)
   The data file is the same SQLite file the Node server used (data/erp.db), so nothing has to be moved.
   ===================================================================== */
@SpringBootApplication
@EnableScheduling
public class ErpApplication {
    public static void main(String[] args) {
        /* use the computer's own choice of IPv4 or IPv6 (some networks reach Google only over IPv6), as Node does */
        if (System.getProperty("java.net.preferIPv6Addresses") == null) System.setProperty("java.net.preferIPv6Addresses", "system");
        /* school time everywhere: dates, "Today hh:mm" stamps */
        if (System.getenv("TZ") == null) TimeZone.setDefault(TimeZone.getTimeZone("Asia/Kolkata"));
        AppEnv.init(args);
        SpringApplication app = new SpringApplication(ErpApplication.class);
        app.setDefaultProperties(AppEnv.springProps());
        app.setLogStartupInfo(false);
        app.run(args);
    }
}
