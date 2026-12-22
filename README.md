# Vidya Vikas School ERP

A school ERP for Vidyaa Vikas: one shared record for the director, principal, faculty, office staff, parents and students. The server is Spring Boot (Java 21) with a SQLite file; the app itself is plain browser scripts.

Live demo: https://vidyaa-vikas-erp.onrender.com (Render free plan: the first visit after 15 idle minutes takes about a minute to wake up). https://vidyaa-vikas-vercel-demo.vercel.app serves the same pages from Vercel and forwards every `/api` request to the Render server (a rewrite in the Vercel project's `vercel.json`), so both addresses use one Java server.

## Run it

Needs Java 21 (Eclipse Temurin). Maven comes with the project (`backend/mvnw`).

```
npm run build                       # once, and after every server change (makes backend/target/vidyaa-vikas-erp.jar)
npm run dev                         # http://localhost:8090
npm run dev -- --lan --port=8092    # also reachable from phones on the same Wi-Fi
npm run dev -- --data=my-data       # keep the data file in another folder
```

Without npm: `cd backend && mvnw.cmd package -DskipTests`, then `java -jar backend/target/vidyaa-vikas-erp.jar` from the project folder.

On Windows you can also double-click `Start Vidyaa Vikas ERP.bat` (it builds the server the first time).

The data file is the same `data/erp.db` the old Node server used, so an existing school's data carries on as it is.

The first start creates a fresh data file with demo records in `data/`. The data folder is never committed.

## Portals

| Login | What it is for |
|---|---|
| Director (owner) | School at a glance, final decisions: new staff, large expenses and purchases, concessions, long leave, monthly salary release, fee structure changes |
| Principal | School pulse, class attendance map, approvals, on-duty forms with digital signature, academics, staff |
| Faculty | My day, attendance (FN/AN), marks, syllabus, question papers, leave |
| P.E.T | Victory posts, achievements, teams, on-duty forms, sports items and bill requests |
| Accountant | Fees, fee structure, salary, bills, transport and mess accounts |
| HR | Staff, staff attendance, students, gate registers, data download |
| Admission cell | New admissions, fee sheet |
| Exam cell | Exam timetable, halls, hall tickets |
| Transport | Routes, drivers and attendants with attendance, bills (live tracking locked for now) |
| Warden | Hostel rooms, roll call, outpasses |
| Security | Hostel outpass check, gate entries (visitors, vehicles, school buses), log |
| Admin | Data upload, staff and roles, subject allotment, syllabus, logins, backups, system settings |
| Parent / student | Attendance, homework, results, fees, bus, notices |

Demo logins are shown on the login page.

## How it is built

- `backend/`: the Spring Boot server (`com.vidyaavikas.erp`): the JSON API, logins and sessions, SQLite storage, history, the bin, backups, hourly housekeeping, email outbox, SMS phones, voice notes, question-paper writing
- `server/rules.js`: what each login may see and change. Every save is checked again here, so a browser cannot skip a rule. It is shared with the browser, so it stays JavaScript and runs inside the Java server on GraalJS (`server/bridge.js` connects the two)
- `public/`: the app (plain browser scripts, no build step). Later `v*.js` files extend the earlier ones
- `tests/`: browser checks with puppeteer-core (all logins, phone layouts, readability)

## Not in this repository

- School data (`data/`, `data-*/`, backups): student, staff and salary records
- The principal's signature image: upload it from the principal's login (Settings → Signature)

## Hosting online

Vercel runs only JavaScript, so the Java server goes on a host that runs Docker, e.g. Render (free web service). The current Render service is linked to the public repository without a GitHub connection, so it does not deploy by itself: after each push use **Manual Deploy → Deploy latest commit** in the Render dashboard. To set one up: connect the GitHub repository, choose Docker (the `Dockerfile` is in the project folder) and set:

- `VV_SECRET`: a long random value, so login sessions are signed with a private key
- `VV_MULTI=1` with `KV_REST_API_URL` and `KV_REST_API_TOKEN` (Upstash Redis, free plan): keeps the data in Redis, so nothing is lost when a free server restarts and several copies share one set of records
- the paper-writing keys if wanted: `GROQ_API_KEY`, `CEREBRAS_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`
