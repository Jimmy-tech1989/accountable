# Plan: the Accountable MVP

This plan builds what `docs/spec.md` describes, for the intent in `docs/changes/mvp/intent.md`. Requirement numbers (R1 to R48) and concern numbers refer to the spec. No code has been written yet.

## Files that change

Everything below is new except the docs at the end.

The code is grouped by part of the app, not by kind of file. Everything for deals lives together in the backend and in the frontend, and shared code is kept to what really is used in several places. The CRM is one part (`crm/` in the backend, `features/` in the frontend); later parts such as ERP get folders next to it and use the same database setup, layout and shared components. This replaces the "Repo layout" in the spec.

Logic is written as plain functions next to the routes or components that use it. There's no separate service or repository layer; a function moves to a shared place only when a second part of the app needs it.

### Root

| File | What it holds |
| --- | --- |
| `package.json` | npm workspaces `["frontend"]`; scripts `dev`, `seed`, `test`, `test:backend`, `test:frontend`, `test:e2e`; `engines.node >= 24`; dev dependencies `concurrently`, `cross-env`, `@playwright/test` |
| `package-lock.json` | Lock file |
| `pyproject.toml`, `uv.lock` | Python 3.12; FastAPI, uvicorn, SQLAlchemy, Pydantic (with email validation); dev group pytest and httpx; pytest set to look in `backend/tests` with `backend` on the import path |
| `.python-version` | `3.12` |
| `playwright.config.ts` | Chrome channel, `webServer` entries that start the backend and frontend on test ports with `ACCOUNTABLE_DB` set to a test database |
| `.gitignore` | Add `data/` |

The backend's import root is `backend/`, so its modules are `app.main`, `app.crm.deals` and so on. `npm run dev` starts it with `uv run uvicorn app.main:app --app-dir backend`, and `npm run seed` runs `cd backend && uv run python -m app.seed`. Both work the same on Mac, Linux and Windows.

### Backend (`backend/`)

| File | What it holds |
| --- | --- |
| `app/__init__.py`, `app/crm/__init__.py` | Empty |
| `app/main.py` | FastAPI app, mounts each part's router under `/api`, startup that creates the tables and seeds a new database (R3) |
| `app/db.py` | Database path from `ACCOUNTABLE_DB` (default `data/accountable.db`, folder created if missing), engine, `PRAGMA foreign_keys = ON` on every connection, the shared `metadata`, and `today()` and `now()` in local time as FastAPI dependencies so tests can fix the date (concern 10) |
| `app/seed.py` | Sample data relative to today (R43); drops and recreates the tables; runnable with `python -m app.seed` (R4) |
| `app/crm/tables.py` | The four tables, with their checks and cascades |
| `app/crm/schemas.py` | Pydantic request and response models with the validation rules in R16 |
| `app/crm/organizations.py` | Routes: list with counts and open value (R22), get with contacts, deals and combined timeline (R25), create, update, delete, delete-impact (R17, R18) |
| `app/crm/contacts.py` | Routes: list with `?status=`, get with organization, deals and timeline (R26), create, update, delete, delete-impact (R19) |
| `app/crm/deals.py` | Stages and usual probabilities (R11), the late rule (R14), the stage-change rules as plain functions (R11 to R13, concern 6), board moves and renumbering (R31, concern 7), and the routes, including `POST /deals/{id}/move` and delete-impact (R20). Stage change, entry and close date are saved in one transaction |
| `app/crm/activities.py` | Routes: list, create, update, delete, `PATCH .../done`, 409 on stage-change entries; the timeline query that organizations, contacts and deals use (newest first) |
| `app/crm/dashboard.py` | `GET /dashboard` and the functions behind each figure (R36 to R41) |
| `tests/conftest.py` | Temporary database per test, test client, fixed `today` |
| `tests/test_*.py` | See Proof |

### Frontend (`frontend/`)

Styling uses CSS Modules, which come with Vite. Each component that needs styles has a `.module.css` file next to it. The brand's colors, radii, shadows and fonts are CSS variables in `styles.css`, and the modules use those variables, so a color is never written twice.

| File | What it holds |
| --- | --- |
| `package.json`, `tsconfig*.json`, `vite.config.ts`, `index.html` | Vite React TypeScript app; `/api` proxy to the backend; Vitest config |
| `src/main.tsx` | Fonts from `@fontsource`, global styles, Query client, router |
| `src/App.tsx` | Routes for every page and the shared layout |
| `src/styles.css` | Brand tokens as CSS variables (spec's color table, panel radius and shadow, fonts), page background, base type |
| `src/api.ts` | `fetch` wrapper: JSON in and out, 422 responses turned into field errors, 404 and other errors into a message |
| `src/lib/format.ts` | Money (R46), percentages, dates and times, the dashboard's date line |
| `src/lib/stages.ts` | Stage order, open stages, usual probabilities, stage and status colors (concern 2), late and overdue checks (R14, R15) |
| `src/components/Layout.tsx` (+ `.module.css`) | Icon rail with the five sections, page shell, page title |
| `src/components/DataTable.tsx` (+ `.module.css`) | TanStack Table with search, sort, row actions, empty state (R21, R47) |
| `src/components/FormDialog.tsx` (+ `.module.css`) | Radix dialog that holds any of the record forms, with Save and Cancel |
| `src/components/DeleteDialog.tsx` | Radix dialog that loads delete-impact counts and shows the message (R17) |
| `src/components/Tags.tsx` (+ `.module.css`) | Stage badge, status tag, Late and Overdue tags |
| `src/components/fields.tsx` (+ `.module.css`) | Text, select, date, money and record-picker inputs for React Hook Form, with their error text |
| `src/features/organizations/` | `queries.ts` (fetch functions and Query hooks), `OrganizationForm.tsx` (with its Zod schema), `OrganizationsPage.tsx`, `OrganizationPage.tsx`, their `.module.css` |
| `src/features/contacts/` | Same shape, with the status filter on `ContactsPage.tsx` (R23) |
| `src/features/deals/` | Same shape, with the Late tag and expected revenue (R24, R27) |
| `src/features/activities/` | `queries.ts`, `ActivityForm.tsx` (with its Zod schema, R29), `Timeline.tsx` (R28) |
| `src/features/pipeline/` | `PipelinePage.tsx`, `Board.tsx`, `Column.tsx`, `Card.tsx`, their `.module.css`, and `board.ts`: the pure functions for moving a card and working out board and column totals (R31, R32) |
| `src/features/dashboard/` | `queries.ts`, `DashboardPage.tsx`, `RevenueChart.tsx`, `DealsWonChart.tsx`, `PipelineBars.tsx`, `Funnel.tsx`, `FollowUps.tsx`, `RecentActivity.tsx`, their `.module.css` |
| `src/NotFound.tsx` | Page for an unknown address |
| `src/**/*.test.ts(x)` | Next to the file they test. See Proof |

### End to end (`e2e/`)

| File | What it holds |
| --- | --- |
| `helpers.ts` | Console-error and outside-request watcher, reseed before each file, drag helper for dnd-kit |
| `*.spec.ts` | See Proof |

### Docs

| File | Change |
| --- | --- |
| `docs/STATUS.md` | How to run, test and reseed (R1); what's done, updated at the end of each phase |
| `docs/changes/mvp/plan.md` | This file |

## Order of work

Each phase ends with its tests passing, a commit, and `docs/STATUS.md` updated.

### Phase 1: Skeleton and commands

1. Root `package.json` with workspaces, `pyproject.toml` with the backend dependencies added through `uv add`, the Vite app in `frontend/`.
2. `app/main.py` with one `GET /api/health`, and a frontend page that calls it through the proxy.
3. `npm run dev` with `concurrently`, and `npm test` running pytest, Vitest and Playwright one after another, each with one placeholder test.
4. Playwright config starting both servers on separate ports with a test database.

Done when `npm run dev` shows the page, and `npm test` passes from a fresh clone with nothing running. Covers R1 and R6 in outline.

### Phase 2: Backend data and rules

1. `db.py` and `crm/tables.py`: tables with checks, cascades and the foreign-keys setting, plus `today()` and `now()`.
2. `crm/schemas.py` with the validation rules (R16).
3. `crm/organizations.py`, `crm/contacts.py` and `crm/activities.py` with the timeline query and delete-impact counts.
4. `crm/deals.py` with stage rules, board moves and delete impact.
5. `crm/dashboard.py`.
6. `seed.py`, seeding on first start (R3) and `npm run seed` (R4).

Done when the backend tests in Proof pass and the seeded API gives sensible answers on every endpoint. Covers the backend side of R3 to R5, R7 to R20 and R36 to R43.

### Phase 3: Frontend foundation

1. Fonts and `styles.css` with the brand tokens from the spec and mockup C.
2. `Layout` with the icon rail, and routes for every page as empty placeholders.
3. `lib/format.ts` and `lib/stages.ts` with their unit tests.
4. `api.ts`.
5. Shared components: `DataTable`, `FormDialog`, `DeleteDialog`, `Tags`, `fields`, and the toaster for "Deal saved".

Done when every route opens in the right layout with no console errors, and the `lib/` tests pass. Covers R2, R35 and part of R44 to R47.

### Phase 4: Tables, record pages and activities

1. `features/organizations`: table, page, add, edit and delete.
2. `features/contacts`: table with the status filter and counts, and the contact page.
3. `features/deals`: table with the Late tag, and the deal page with expected revenue.
4. `features/activities`: timeline and activity form, Log activity from contact and deal pages, the follow-up Done checkbox, and Edit and Delete on notes, calls and emails only.

Done when each table and page works on the seeded data and the end-to-end tests for tables, record pages, activities and deletes pass. Covers R17 to R29.

### Phase 5: Pipeline

1. `features/pipeline`: board with six tinted columns and cards, and the header strip with totals.
2. dnd-kit sorting across and within columns, with the keyboard sensor (R34).
3. Instant update in the Query cache using `board.ts`: cards and all totals change at once and roll back with an error message if the save fails (R31, R32).
4. Add deal in each column with its stage set (R33).

Done when the pipeline end-to-end tests pass, including the refresh check. Covers R30 to R34.

### Phase 6: Dashboard

1. Midnight hero with the date, six figures and the revenue line chart.
2. Deals-won bar chart, pipeline-by-stage bars and the funnel.
3. Follow-ups with Done, and recent activity with links.

Done when the dashboard end-to-end tests pass and the screen matches `docs/mockups/mockup-c.png` by eye. Covers R35 to R42.

### Phase 7: Finish and check by hand

1. Fill any gaps in the end-to-end tests and run `npm test` from a fresh clone.
2. Check `npm run dev` and `npm run seed` on Linux and Windows (or ask the user to), and with no internet connection (R2).
3. Use every section and action in Chrome as a salesperson would, compare each screen with the mockup and the brand, and keep the console open (success criterion 8, R48). Fix what turns up.
4. Final `docs/STATUS.md`: how to run, test and reseed, what's done, and known limits (concerns 9, 10 and 12).

## Risks

| Risk | What could go wrong | How we handle it |
| --- | --- | --- |
| Board drag and drop | Sorting across several dnd-kit containers, with saved positions and instant updates, is the trickiest part of the build; cards could jump back or land in the wrong place | One source of truth (the Query cache). The new order comes from a pure function in `features/pipeline/board.ts` with unit tests. The backend renumbers both columns in one transaction and returns the new order, which replaces the cache |
| Playwright and dnd-kit | dnd-kit's pointer sensor ignores Playwright's instant `dragTo`, so drag tests are flaky | A helper that presses, moves in small steps and releases with `page.mouse`, and a keyboard-drag test as a second way |
| "Today" in tests | Late deals, overdue follow-ups and the 12-month charts depend on the date, so tests can pass today and fail tomorrow | The backend gets the date only from `today()` and `now()` in `db.py`, which pytest overrides. End-to-end tests compare the screen with figures they get from the API at run time, never hard-coded numbers |
| SQLite foreign keys | SQLite ignores `ON DELETE` rules unless foreign keys are switched on for each connection, so deletes would quietly leave orphans | Switch them on in a connect event in `db.py`; a pytest test checks the setting and each cascade |
| Cross-platform commands | Setting environment variables and starting two processes works differently on Windows | `cross-env` and `concurrently`, no shell syntax in npm scripts beyond `cd` and `&&`, and Python only through `uv run` |
| Installed Chrome required | Playwright's `channel: "chrome"` fails if Chrome isn't installed | Say so in `docs/STATUS.md`; Playwright's own error message is clear enough |
| Ports in use | Dev and test servers clash if both run at once | Tests use their own ports (8100 and 5273) |
| Seeding while the app runs | `npm run seed` can find the database locked, or the open app shows old data | The seed drops and recreates the tables in one transaction; STATUS tells the user to refresh the browser after a reseed |
| Console errors | Recharts warns about zero-size containers on first render and React warns about keys; either fails R48 | Charts get fixed heights. Every end-to-end test fails on any console error or warning, so these show up early |
| Offline fonts | A stray Google Fonts link or CDN script breaks R2 | Fonts come only from `@fontsource`; an end-to-end check fails on any request to another host |
| Funnel and chart look | Recharts' default funnel and bars won't match mockup C without work | Leave time in Phase 6; use Recharts' own options for custom shapes and labels instead of drawing charts by hand |
| CSS Modules drift | Colors, spacing or radii typed straight into module files instead of the tokens, so screens drift from the brand | Every color, radius and shadow comes from a variable in `styles.css`; check for hex values outside that file at the end of each phase |
| Seed drift | Sample data written relative to the seed day goes stale (concern 9) | Expected and documented; `npm run seed` brings it back |
| No migrations | Changing a table after Phase 2 wipes the data (concern 12) | Fine for the MVP; change tables only through `seed` |

## Proof

`npm test` runs all three test suites against databases of their own and fails if any test fails. Passing tests are necessary but not enough: the check by hand in Phase 7 covers success criterion 8.

### Backend unit tests (pytest, `backend/tests/`)

Each test runs on a fresh temporary database with `today` fixed.

- `test_db.py`: foreign keys are switched on; an activity with neither contact nor deal is refused; the stage, status and type checks refuse bad values; a value below zero and a probability outside 0 to 100 are refused.
- `test_validation.py` (R16): required fields for each record, a bad email, a bad website, and a 422 that names the field.
- `test_organizations.py`: create; list with contact count, open-deal count and open value (R22); get with contacts, deals and the combined timeline newest first (R25); update; 404.
- `test_contacts.py`: create with lead as the default status (R8), the `?status=` filter, and get with organization, deals and timeline (R26).
- `test_deals.py`:
  - a new deal takes its stage's usual probability unless one is given (R11)
  - a stage change sets the new stage's probability, and a probability given in the same update wins (concern 6)
  - a stage change writes one "Moved from X to Y" entry dated now (R12), and there's no entry when the stage stays the same
  - Won and Lost set the close date to today and leave the contact's status alone (R13)
  - the late flag is set for open stages with a close date before today, and not for Won, Lost, today or no date (R14)
  - a stage change from the form puts the deal at the top of its new column (concern 7)
- `test_move.py` (R31): a move to another column at a given place renumbers both columns with no gaps or duplicates; moves up and down within a column; a move to the end and to an empty column; stage rules apply only when the stage changes; a failed move leaves nothing changed.
- `test_activities.py`: create needs a contact or a deal; stage-change entries can't be created, edited or deleted by hand (409); the `done` toggle; lists by contact and by deal.
- `test_deletes.py` (R17 to R20): impact counts for each kind of record. Deleting an organization keeps its contacts and deals with no organization. Deleting a contact deletes its activities, including ones also on a deal, and clears it as main contact. Deleting a deal deletes its activities, including stage changes and ones also on a contact.
- `test_dashboard.py` (R36 to R41), on a small known data set:
  - each headline figure
  - 12 months including the current one, zeros for empty months, and deals counted in the month of their close date
  - pipeline by stage: count, value and expected revenue
  - the funnel counts each open or Won deal in its stage and every stage before it, and leaves out Lost deals (concern 3)
  - the 10 latest activities, stage changes included
  - follow-ups: overdue oldest first, then upcoming soonest first, with done ones left out and stage changes never counted (R15)
- `test_seed.py` (R43): counts in range; every stage and status present; at least 4 late deals, 5 overdue and 5 upcoming follow-ups; Won and Lost close dates within the last 12 months; each deal's latest stage-change entry matches its stage; reseeding replaces everything.
- `test_startup.py` (R3): a missing database file is created and seeded at startup, and an existing one is left alone.

### Frontend unit tests (Vitest, next to the files they test)

- `lib/format.test.ts` (R46): cents to "$48,500 USD" and "$48,500"; zero; large values; expected revenue rounding; date and time display; the dashboard date line.
- `lib/stages.test.ts`: stage order, open stages, usual probabilities (R11), colors as in concern 2, and late and overdue checks with a fixed today (R14, R15).
- `features/pipeline/board.test.ts` (R31, R32): moving a card within a column and across columns gives the right order; board and column totals and expected revenue before and after a move; Won and Lost left out of the board's open totals.
- `features/activities/ActivityForm.test.ts` (R16, R29): needs a contact or a deal; description and date are required; the contact or deal is filled in when logged from its page.
- `features/organizations/OrganizationForm.test.ts`, `features/contacts/ContactForm.test.ts`, `features/deals/DealForm.test.ts` (R16): required fields, email, website, value and probability, tested through each form's exported Zod schema.
- `components/DataTable.test.tsx` (R21): search matches any shown column as you type; clicking a heading sorts and clicking again reverses; empty-state text (R47).
- `components/DeleteDialog.test.tsx` (R17): the message names the record and shows the counts for each kind.

### End-to-end tests (Playwright Test with the installed Chrome, `e2e/`)

The config starts both servers on test ports with a freshly seeded test database. Every test fails on any browser console error and on any request to another host (R2, R48).

- `dashboard.spec.ts` (R35 to R42, criteria 1 and 6): `/` is the dashboard; the hero figures, line chart, bar chart, pipeline bars and funnel are there; the figures match `GET /api/dashboard`; overdue and upcoming follow-ups are listed in order.
- `organizations.spec.ts` (R21, R22, R25): add, search, sort and edit; open the page and see its contacts, deals and timeline; a refresh keeps the change.
- `contacts.spec.ts` (R21, R23, R26): add a lead; filter by each status with its count; search, sort and edit; open the page and follow the organization link.
- `deals.spec.ts` (R21, R24, R27): add, search, sort and edit; a late deal shows "Late"; changing the stage in the form adds a stage-change entry and updates the probability.
- `pipeline.spec.ts` (R30 to R34, criterion 4):
  - drag a card to another column and check the stage, the probability, the totals before the save finishes, and the deals table
  - drag within a column, higher and lower; after a refresh the order stays
  - drag with the keyboard
  - Add deal in a column starts the deal at that stage
  - late cards show "Late"
  - a failed save (the request intercepted to return 500) puts the card back and shows an error
- `activities.spec.ts` (R28, R29, criterion 5): log a call with a follow-up from a contact and see it at the top of the timeline and on the dashboard; log one from a deal; edit it and delete it; stage-change entries have no Edit or Delete; ticking Done on the dashboard takes it off the list.
- `won.spec.ts` (R13, criterion 6): move a deal to Won; its close date is today, the dashboard's won this month and revenue go up, and recent activity shows the stage change.
- `deletes.spec.ts` (R17 to R20, criterion 2): each delete dialog's message and counts; Cancel keeps the record; confirming removes it, and linked records are kept, unlinked or deleted as described.
- `persistence.spec.ts` (R5, criterion 2): a change survives a refresh; it's still there after the test restarts the backend; reseeding brings back the sample data.

### By hand (Phase 7)

Success criterion 8: someone uses every section and action in a real Chrome window with the console open, checks each screen against mockup C and the brand by eye, and confirms that `npm run dev` starts the app from a fresh clone. The results go in `docs/STATUS.md`.
