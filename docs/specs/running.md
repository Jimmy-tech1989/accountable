# Spec: Running it, the database and Render

Part of the spec. `docs/spec.md` has the summary and the index.

## Running it

- **R1.** `npm run dev` starts the backend and the frontend together with one command that works on Mac, Linux and Windows. The app opens at http://localhost:5173. It needs Node.js 24 or later and uv, after `npm install` once, and the settings below. If one is missing, the app doesn't start and says which. `docs/STATUS.md` says how to run it.
- **R2.** The app needs an internet connection, for Supabase. The browser talks only to Accountable's own address and to Supabase for signing in: no fonts, scripts or images from anywhere else. If the connection drops while it's open, loading and saving fail with a message, a form keeps what's typed, and everything works again once the connection is back.
- **R3.** When the backend starts, it brings the database up to date by running any migrations it hasn't had yet. If the database is new, it fills it with the sample data in the same transaction. New means it has none of Accountable's tables, so a first start that was cut short is seeded by the next one. An existing database keeps its data. If a migration fails, nothing is changed and the app doesn't start.
- **R4.** `npm run seed` deletes all data and loads fresh sample data. It doesn't need the app running. It's all or nothing: if it fails partway, the old data is still there. It first says which database it will wipe, by host and name, never showing the password. A local SQLite file is then reseeded without asking. Any other database is wiped only after the person types `wipe`. Anything else, or no one there to type, leaves it untouched. It doesn't change who can sign in.
- **R5.** Every change is saved to the database when it's made. A browser refresh or a restart shows it.
- **R6.** `npm test` runs the backend, frontend and end-to-end tests in that order, even when an earlier suite fails, and fails if any test fails or the backend's or frontend's unit tests cover less than 80%. The tests use SQLite databases, ports and a sign-in of their own (concern 20). They never use the settings in `.env` or touch Supabase, they pass with or without that file, and they need no internet connection and nothing else running.
- **R63.** The app runs on Render's free plan as one web service at its onrender.com address. FastAPI serves the built frontend and the API from that one address, and any page address opens directly or after a refresh. `render.yaml` describes the service. The settings are entered in Render and aren't in the file.
- **R64.** `npm run build` then `npm start` runs the app on this computer the way Render runs it, at http://localhost:8000.

## Sample data

- **R43.** About 12 organizations across at least 6 industries; about 40 contacts at every status, a few with no organization; about 35 deals at every stage, including Won and Lost deals with close dates spread over the last 12 months, open deals closing over the next months, and at least 4 late deals; about 120 activities of every type, with stage-change entries matching each deal's stage, at least 5 overdue follow-ups, at least 5 due in the next week, and some done. Names are invented and realistic. The records are spread across three invented teammates (concern 19). All dates are relative to the day the seed runs, by the clock of the computer or server running it, and no activity is dated later than that moment.

## Design decisions

- **Concern 9. Sample data gets old.** It's written relative to the day it was seeded. Weeks later, upcoming follow-ups become overdue and the charts drift. That's expected; `npm run seed` brings it back.
- **Concern 12. Migrations.** Every change to the tables is a migration, kept in the repo and run when the app starts, so a table can change without wiping the data. They work on both SQLite and Postgres. During a deploy, Render can have the old and new versions running together, so only one start at a time runs them.
- **Concern 19. Who added the sample data.** Nobody is signed in when it's loaded, and every record has to show who added it. So it comes with three invented teammates, with example.com emails. They're names only and can't sign in.
- **Concern 22. The free plans sleep.** Render's free plan stops the app after 15 minutes without a visit, and the next visit waits about a minute for it to start. Supabase's free plan pauses a project with little activity over 7 days, after a warning email to its owner. Someone then has to resume it in the dashboard, within 90 days. Paid plans remove both.

## How it runs

```
Browser  --->  Vite dev server (frontend, port 5173)
                 | /api/* proxied
                 v
               FastAPI (backend, port 8000)  --->  Postgres on Supabase

Browser  --->  Supabase Auth, for signing in and renewing the session
```

`npm run dev` uses `concurrently` to start uvicorn for the backend and Vite for the frontend. Vite proxies `/api` to the backend, so the browser uses one address for the app. On Render, and with `npm start`, there is no Vite server: FastAPI serves the built frontend as well as `/api`.

| Environment variable | Default | Use |
| --- | --- | --- |
| `DATABASE_URL` | none, required | The database, normally Postgres on Supabase |
| `SUPABASE_URL` | none, required | The Supabase project, for signing in and checking tokens |
| `SUPABASE_PUBLISHABLE_KEY` | none, required | The key the browser uses to sign in |
| `PORT` | `8000` | The port for `npm start` and Render |
| `ACCOUNTABLE_API_PORT` | `8000` | Where Vite finds the backend |
| `ACCOUNTABLE_WEB_PORT` | `5173` | The frontend's port |

The first three are in `.env` at the repo root, which git ignores, and on Render they're entered in its dashboard. Render sets `PORT` itself. The frontend is given the Supabase address and the publishable key and nothing else, so the database password can't end up in the browser.

`DATABASE_URL` can also be a SQLite file, such as `sqlite:///data/accountable.db`, with a relative path starting at the repo root. Signing in still goes through Supabase. The file from before migrations can't be brought up to date: the app says so and asks for `npm run seed`.

The end-to-end tests set their own values: `data/e2e.db`, ports 8100 and 5273, and the stand-in sign-in.

## Setting up Supabase

Done once, in Supabase's dashboard:

1. Turn off new sign-ups (concern 17). Set the shortest password to 8 characters and require the current password for a password change (R66). Leave reauthentication for password changes off, because it sends a code by email.
2. Check that the project signs tokens with an asymmetric key, the kind the backend can check with a public key.
3. Copy the session pooler connection string for `DATABASE_URL`. The direct one needs IPv6, which Render doesn't have.
4. Add each person as a user with an email and a password, already confirmed. Don't send an invitation: its link needs a page for choosing a password, and there isn't one.
