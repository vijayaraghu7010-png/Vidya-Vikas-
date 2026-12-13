# Vidya Vikas School ERP

A school ERP for Vidyaa Vikas: one shared record for the director, principal, faculty, office staff, parents and students. It runs on plain Node.js with a SQLite file, and nothing has to be installed beyond Node.

Live demo: https://vidyaa-vikas-vercel-demo.vercel.app (demo data, reset from time to time)

## Run it

Needs Node.js 22.5 or newer.

```
npm run dev                         # http://localhost:8090
npm run dev -- --lan --port=8092    # also reachable from phones on the same Wi-Fi
npm run dev -- --data=my-data       # keep the data file in another folder
```

On Windows you can also double-click `Start Vidyaa Vikas ERP.bat`.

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

- `server/server.js`: HTTP server, sessions, SQLite storage, backups, hourly housekeeping
- `server/rules.js`: what each login may see and change. Every save is checked again here, so a browser cannot skip a rule
- `server/mail.js`: email outbox (needs the school's mail account, set in Admin)
- `public/`: the app (plain browser scripts, no build step). Later `v*.js` files extend the earlier ones
- `tests/`: browser checks with puppeteer-core (all logins, phone layouts, readability)

## Not in this repository

- School data (`data/`, `data-*/`, backups): student, staff and salary records
- The principal's signature image: upload it from the principal's login (Settings → Signature)

## Deploying on Vercel

Set the `VV_SECRET` environment variable to a long random value so login sessions are signed with a private key.
