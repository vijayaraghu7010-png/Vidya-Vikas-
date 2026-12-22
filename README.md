# Vidya Vikas School ERP

A school ERP for Vidyaa Vikas: one shared record for the director, principal, faculty, office staff, parents and students. The server is Node.js; online it runs on Vercel with the data in Upstash Redis, on a computer it keeps the data in one SQLite file. The app itself is plain browser scripts.

Live: https://vidyaa-vikas-vercel-demo.vercel.app (the pages and the `/api` server both on Vercel; every record, login, setting, upload, history line and phone registration is in the Upstash store).

## Run it

Needs Node.js 22.5 or newer.

```
npm install --omit=dev
npm start                                   # http://localhost:8090, data in data/kv.db
npm run lan -- --port=8092                  # also reachable from phones on the same Wi-Fi
npm start -- --data=my-data                 # keep the data in another folder
npm run import -- data/erp.db --data=data   # once: copy an old erp.db (Java or old Node server) into data/kv.db
```

On Windows you can also double-click `Start Vidyaa Vikas ERP.bat` (it installs what is needed and copies `data/erp.db` the first time).

If `KV_REST_API_URL` and `KV_REST_API_TOKEN` are set, the computer uses that Upstash store instead of `data/kv.db` (set `VV_LOCAL=1` to stop that). The import refuses to write online unless `VV_IMPORT_ONLINE=1`.

The first start with no data creates demo records. The data folder is never committed.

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

- `server/app.js`: the JSON API, logins and sessions, history, the bin, backups, housekeeping, email outbox, SMS phones, voice notes, question-paper writing, profile photos, maintenance mode
- `server/kv.js` + `server/db.js`: where everything is kept (Upstash online, `data/kv.db` on a computer); a save is refused if someone else changed the same record at that moment, so no change is lost
- `server/push.js`: phone notifications (web-push)
- `server/rules.js`: what each login may see and change. Every save is checked again here, so a browser cannot skip a rule
- `api/index.js`: the Vercel function; `server/server.js`: the same server on a computer
- `backend/`: the earlier Spring Boot server (no longer used)
- `public/`: the app (plain browser scripts, no build step). Later `v*.js` files extend the earlier ones
- `tests/`: browser checks with puppeteer-core (all logins, phone layouts, readability)

## Not in this repository

- School data (`data/`, `data-*/`, backups): student, staff and salary records
- The principal's signature image: upload it from the principal's login (Settings → Signature)

## Hosting online

Vercel (project `vidyaa-vikas-vercel-demo`): the pages from `public/`, every `/api` request to `api/index.js`. The deploy folder holds `public/` (without the principal's signature image), `server/`, `api/`, `package.json`, `package-lock.json` and `vercel.json`. Settings (environment variables):

- `KV_REST_API_URL`, `KV_REST_API_TOKEN`: the Upstash Redis store (all data lives here, under keys starting `vv:`)
- `CRON_SECRET` (recommended): Vercel Cron sends it to `/api/cron`, the daily timed jobs (backup, bin, old history); between those, ordinary requests run them when due
- `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1` (optional): not needed, the app sends files over 3 MB in parts
- the paper-writing keys if wanted: `GROQ_API_KEY`, `CEREBRAS_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`
