# Spec: Architecture

Part of the spec. `docs/spec.md` has the summary and the index. How the app starts, its ports and its environment variables are in `running.md`.

## Repo layout

The code is grouped by part of the app, not by kind of file. The CRM is one part; later parts such as ERP get folders next to it and share the database setup, layout and components. Logic is plain functions next to the routes or components that use it, with no separate service or repository layer.

```
package.json            npm scripts, workspaces: ["frontend"]
pyproject.toml, uv.lock backend dependencies
playwright.config.ts    starts the app for the end-to-end tests
render.yaml             the Render service, without the settings' values
scripts/                with-env.mjs, which runs a command with your settings loaded
backend/
  app/
    main.py             FastAPI app, routes under /api, the built frontend, startup, plain-word errors
    settings.py         reads the settings and names any that are missing
    db.py               engine, transactions, today() and now()
    people.py           checks the token, the signed-in user, names and initials
    search.py           the search in the top bar
    migrations/         one file for each change to the tables
    seed.py             sample data, also run by `npm run seed`
    crm/
      tables.py         the four tables (SQLAlchemy Core)
      schemas.py        request models and validation
      organizations.py, contacts.py, deals.py, activities.py, dashboard.py
                        routes and rules for each
  tests/                pytest
frontend/src/
  main.tsx, App.tsx     setup, and the route for each page
  styles.css            brand tokens as CSS variables for both modes, base styles, buttons, panels
  api.ts, types.ts      fetch wrapper, and the shapes the API returns
  auth.ts               signing in and out, the only file that talks to Supabase
  lib/                  money, dates, stages and their colors
  components/           layout, top bar, user menu, search, data table, record page layout, form and delete dialogs, fields, tags
  features/             organizations, contacts, deals, activities, pipeline, dashboard, sign-in
  *.test.ts(x)          Vitest, next to the file they test
e2e/                    Playwright Test, and the stand-in sign-in
data/                   SQLite files, for the tests and for a local database (git ignored)
```

## Data model (SQLAlchemy Core, on Postgres or SQLite)

Postgres on Supabase holds the real data, and the tests use SQLite. Every table but **people** also has an integer key `id`, `created_at` and `updated_at`, and `created_by` and `updated_by`, both not null and pointing to **people** (R57), and a whole number `version` that goes up by one with each change. Renumbering a deal's neighbors on the board isn't a change to them, so it leaves their `version`, `updated_at` and `updated_by` alone. Times are in UTC.

| Table | Columns |
| --- | --- |
| **organizations** | `name` not null, `website`, `industry`, `notes` |
| **contacts** | `name` not null, `email`, `phone`, `job_title`, `organization_id` (on delete set null), `status` not null in (lead, qualified, customer) |
| **deals** | `name` not null, `organization_id` (on delete set null), `contact_id` (on delete set null), `stage` not null in (new, qualified, proposal, negotiation, won, lost), `value_cents` integer not null >= 0, `probability` integer not null 0 to 100, `close_date`, `position` integer not null (place in its column, 0 at the top) |
| **activities** | `type` not null in (note, call, email, stage_change), `contact_id` (on delete cascade), `deal_id` (on delete cascade), `description` not null, `occurred_at` not null, `follow_up_date`, `done` not null default false. A check makes sure at least one of `contact_id` and `deal_id` is set |
| **people** | `id` (the user's id in Supabase), `email` not null |

- A person is added to **people** the first time they use the app, and their email is updated if it changes in Supabase. The name and initials are worked out from the email and aren't stored. The table is there because a token only describes the person who sent it, and a record has to show the names of others, including people since removed from Supabase.
- On Postgres, every table has row level security on and no policies (concern 17).
- Foreign keys are switched on for every connection to SQLite, and the delete rules (R18 to R20) live in the database. The cascade on both of an activity's keys means it goes when either its contact or its deal goes.
- Money is stored in whole cents so totals never pick up rounding errors. The $10 billion limit on a deal keeps totals exact in the browser. Amounts are stored as 64-bit integers, because the limit in cents is too big for Postgres's ordinary ones. Expected revenue is rounded half up to whole cents for each deal, then added up.
- Every change runs in one transaction that waits for any other writer before it first reads, on Postgres as well as SQLite, so teammates' moves can't mix. A stage change saves the stage, probability, close date, board places and timeline entry together, so a failed save leaves nothing half done, and places in a column never have gaps or duplicates.

## API

All under `/api`, JSON in and out. Every request carries the user's token and their browser's time zone (R55, R65). Records and activities come back with the names of who added them and who last changed them, and their `version`. A `PUT` sends back the `version` the form was opened with, and is refused if the record has moved on (R67). Lists return every row, because a small team's data is small enough to filter and sort in the browser.

| Method and path | What it does |
| --- | --- |
| `GET /health` (not under `/api`) | Says the app is up, for Render and the tests. No sign-in needed, and it doesn't use the database |
| `GET /me` | The signed-in user's name, initials and email |
| `GET /search?q=` | Matching organizations, contacts and deals, up to five of each, with the number found |
| `GET/POST /organizations` | List with contact and open-deal counts and open value; create |
| `GET/PUT/DELETE /organizations/{id}` | One with its contacts, deals and combined timeline; update; delete |
| `GET /organizations/{id}/delete-impact` | Counts for the delete dialog |
| `GET/POST /contacts` | List, `?status=` optional; create |
| `GET/PUT/DELETE /contacts/{id}` | One with organization, deals and timeline; update; delete |
| `GET /contacts/{id}/delete-impact` | Counts for the delete dialog |
| `GET/POST /deals` | List in board order, with organization and contact names, expected revenue and a `late` flag; create |
| `GET/PUT/DELETE /deals/{id}` | One with timeline; update (applies R11 to R13 if the stage changes); delete |
| `GET /deals/{id}/delete-impact` | Counts for the delete dialog |
| `POST /deals/{id}/move` | Body `{stage, position}`: moves the deal on the board, renumbers the columns, applies R11 to R13 if the stage changed, and returns every deal |
| `GET/POST /activities` | List, `?contact_id=`, `?deal_id=` optional; create a note, call or email |
| `PUT/DELETE /activities/{id}` | Update or delete a note, call or email |
| `PATCH /activities/{id}/done` | Body `{done}` |
| `GET /dashboard` | Today's date, headline figures, 12 months of won revenue and count, pipeline by stage, funnel, 10 latest activities, follow-ups |

Errors: 401 without a valid token; 404 for a missing record; 409 for changing a stage-change entry, and for saving over a newer version, with who changed it, when, and the record as it is now; 422 for invalid input, with the field and a plain-word message for each problem, including a link to a record that no longer exists and a record number too large to be one, and for a missing or unknown time zone.

The backend works out the dashboard's figures and the `late` and `overdue` flags. The pipeline applies the same stage, late and expected-revenue rules in the browser (`features/pipeline/board.ts`), so it can show a move before it's saved; the backend's answer then replaces it.

## Frontend

**Libraries**

- React Router for the pages
- TanStack Query for fetching, caching and refreshing after each change, and for the board's instant update
- Supabase's own JavaScript library for signing in, renewing the session and changing the password, and nothing else: all data goes through the backend
- TanStack Table for search, sort and the table layout
- dnd-kit for the pipeline, including keyboard dragging
- Recharts for the line, bar and funnel charts. The open-pipeline bars are plain HTML and CSS
- React Hook Form with Zod for the forms and their checks
- cmdk for the list of search results, with its arrow keys and groups
- Radix UI for dialogs, the user menu and the Done checkbox, so focus and keyboard work properly. Dropdowns are the browser's own
- sonner for the short messages after a save
- `@fontsource` packages for the fonts, and lucide-react for icons

Styling uses CSS Modules. Every color, radius and shadow comes from a variable in `styles.css`. Dark mode gives the same variables other values in one block of that file, so no component has dark mode styles of its own. The theme choice is kept in the browser's local storage and applied before the page is first drawn. Times are turned into local time, and back to UTC, in the browser.

**Pages and addresses**

| Address | Page |
| --- | --- |
| `/` | Dashboard |
| `/pipeline` | Pipeline board |
| `/deals`, `/deals/:id` | Deals table, deal page |
| `/contacts`, `/contacts/:id` | Contacts table, contact page |
| `/organizations`, `/organizations/:id` | Organizations table, organization page |

The sign-in screen has no address of its own: it takes the place of whichever page was asked for.

## Testing

`AGENTS.md` says when to run the tests and the other checks. Every unit test runs in under a second on a developer's computer, because CI is much slower.

- **Backend (pytest, `backend/tests/`):** each test runs on a fresh temporary SQLite database, with the time fixed. Covers the database rules, validation, every route, stage changes, board moves, deletes, late and overdue, each dashboard figure, the sample data, the first start, the migrations, every route refusing a missing, expired or forged token, who added and changed each record, saving over a newer version, names, search, time zones either side of midnight, and the seed command's confirmation.
- **Frontend (Vitest):** money and date formatting, stages, the board's moves and totals, the forms' rules, table search and sort, the delete messages, the theme choices and their default, the sign-in screen, the user menu, changing a password, the choices when a save is refused, the search box, local times, and each page run against a stand-in for the API.
- **End to end (Playwright Test with the installed Google Chrome, `e2e/`):** starts both servers on a freshly seeded test database and uses each section the way a salesperson would, including dragging, deleting, a restart, failed loads, a dropped network, signing in and out, searching, changing a password, two people seeing each other's records and editing the same one, and choosing a theme and finding it still on after a reload. Every test fails on any console error or warning, any failed request it didn't expect, and any request to a host other than the app and the stand-in sign-in (R2, R48).

Nothing automatic runs against Postgres or the real Supabase, so before each deploy someone runs the built app against Supabase (R64) and checks by hand that:

- the app starts and the migrations run
- signing in, changing a password and signing out work
- each kind of record can be added, edited and deleted, and shows who added and last changed it
- dragging a deal within a column and to another one lasts after a refresh
- two windows editing the same record get the choice in R67
- search finds each kind of record in any case, with an accented name too
- with only the publishable key, Supabase's data API returns no records and signing up is refused (concern 17)

This changes real data, so it uses records made for the check and deletes them after.

Passing tests is necessary, but it isn't enough: someone also uses a change in a real browser, with the console open, before it's called done.

## Design decisions

- **Concern 20. Signing in for the tests and ui-check.** They use a small stand-in for Supabase Auth that runs on the computer, has its own invented users and signs tokens with a key of its own. `SUPABASE_URL` points to it, so the app checks those tokens exactly as it checks real ones, and has no switch that skips sign-in. The stand-in lives with the tests and isn't part of what's deployed. One command starts the app with it and the sample data, for ui-check.
