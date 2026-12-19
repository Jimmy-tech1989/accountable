# Spec: Running it and sample data

Part of the spec. `docs/spec.md` has the summary and the index.

## Running it

- **R1.** `npm run dev` starts the backend and the frontend together with one command that works on Mac, Linux and Windows. The app opens at http://localhost:5173. It needs Node.js 24 or later and uv, after `npm install` once. `docs/STATUS.md` says how to run it.
- **R2.** The app works with no internet connection: no fonts, scripts or images from the web. If the network drops while it's open, it goes on loading and saving, because the backend is on the same computer.
- **R3.** When the database is new, the backend creates it and fills it with the sample data. New means it has no tables, so a first start that was cut short is seeded by the next one. An existing database is left alone.
- **R4.** `npm run seed` deletes all data and loads fresh sample data. It doesn't need the app running. It's all or nothing: if it fails partway, the old data is still there.
- **R5.** Every change is saved to the database when it's made. A browser refresh or a restart shows it.
- **R6.** `npm test` runs the backend, frontend and end-to-end tests in that order, even when an earlier suite fails, and fails if any test fails or the backend's or frontend's unit tests cover less than 80%. The tests use databases and ports of their own, so they never touch the user's data, and they need nothing else running.

## Sample data

- **R43.** About 12 organizations across at least 6 industries; about 40 contacts at every status, a few with no organization; about 35 deals at every stage, including Won and Lost deals with close dates spread over the last 12 months, open deals closing over the next months, and at least 4 late deals; about 120 activities of every type, with stage-change entries matching each deal's stage, at least 5 overdue follow-ups, at least 5 due in the next week, and some done. Names are invented and realistic. All dates are relative to the day the seed runs.

## Design decisions

- **Concern 9. Sample data gets old.** It's written relative to the day it was seeded. Weeks later, upcoming follow-ups become overdue and the charts drift. That's expected; `npm run seed` brings it back.
- **Concern 10. "Today" and time zones.** Everything runs on one computer, so "today" is the computer's local date, and times are stored in local time without a time zone. This needs revisiting when the app moves to Render and Supabase.
- **Concern 12. No migrations.** The backend creates tables that don't exist, but it doesn't alter ones that do. Changing a table means `npm run seed`, which wipes the data. A migration tool is for the Supabase move.

## How it runs

```
Browser  --->  Vite dev server (frontend, port 5173)
                 | /api/* proxied
                 v
               FastAPI (backend, port 8000)  --->  SQLite file data/accountable.db
```

`npm run dev` uses `concurrently` to start uvicorn for the backend and Vite for the frontend. Vite proxies `/api` to the backend, so the browser only talks to one address.

| Environment variable | Default | Use |
| --- | --- | --- |
| `ACCOUNTABLE_DB` | `data/accountable.db` | The database file; a relative path starts at the repo root. Git ignores `data/` |
| `ACCOUNTABLE_API_PORT` | `8000` | Where Vite finds the backend |
| `ACCOUNTABLE_WEB_PORT` | `5173` | The frontend's port |

The end-to-end tests set these to `data/e2e.db`, 8100 and 5273.
