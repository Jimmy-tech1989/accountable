# Status

The MVP and dark mode are built. Sign-in, search and the user menu are built on the `multi-user` branch and reviewed, with two nits open, but not yet run against Supabase or deployed. The Linux and Windows check is also left (see Next).

## How to run it

You need Node.js 24 or later, uv and, for the end-to-end tests, Google Chrome. `npm run check` and every commit also need gitleaks (`brew install gitleaks`, or `winget install -e --id Gitleaks.Gitleaks`).

| Command | What it does |
| --- | --- |
| `npm install` | Once, after cloning. It also sets up the pre-commit hook. uv installs Python and the backend's packages by itself on first run |
| `npm run dev` | Starts the backend (port 8000) and the frontend. Open http://localhost:5173 |
| `npm run dev:stand-in` | Starts the app at http://localhost:5174 with fresh sample data and a stand-in for signing in, so it needs no Supabase. `ui-check` uses it. The people and their password are at the top of `e2e/supabase-stand-in.ts` |
| `npm run build`, then `npm start` | Runs the built app at http://localhost:8000, the way Render does. Without a build there are no pages, only `Not Found`. Build again and restart after a frontend change |
| `npm run seed` | Deletes all data and loads fresh sample data. It asks first, unless the database is a local SQLite file. Works with the app stopped; if it's running, refresh the browser after |
| `npm test` | Runs pytest, then Vitest, then Playwright. All three run even if one fails, and it fails if any test fails or unit test coverage is under 80%. Needs nothing running |
| `npm run check` | Formatting, lint, types, gitleaks and `npm test` |
| `npm run check:quick` | The same without the end-to-end tests |
| `npm run format` | Fixes the formatting |

`npm run dev` and `npm run seed` need the settings described in `docs/specs/running.md`, and the data lives in the database they name, normally Postgres on Supabase. On first start, an empty database gets the tables and the sample data. The tests use `data/e2e.db` and ports 8100 and 5273, so they never touch your data and can run beside `npm run dev`.

## Done

- `docs/changes/mvp/intent.md` refined with the user's answers (2026-12-14): what happens to linked records on delete, the usual probability for each stage, required fields, close date set when a deal is won or lost, the dashboard charts covering the last 12 months, activities linked to a contact, a deal or both, and a combined timeline on the organization page.
- `docs/spec.md` written (2026-12-14): 12 concerns with proposed answers, requirements R1 to R48, and the design.
- Three mockups in `docs/mockups/` (2026-12-14); mockup C "Midnight hero" chosen by the user and recorded in the spec.
- `docs/changes/mvp/plan.md` written (2026-12-17): files that change, seven phases, risks, and proof.
- Phase 1 (2026-12-17): root `package.json` with npm workspaces and the `dev`, `seed` and `test` scripts, `pyproject.toml` with uv, the Vite React app, Playwright config.
- Phase 2 (2026-12-17): the backend in `backend/app/`: tables with checks and cascades, validation with plain-word errors, routes for organizations, contacts, deals (stage rules, board moves), activities and the dashboard, sample data, seeding on first start.
- Phase 3 (2026-12-17): brand tokens in `frontend/src/styles.css`, fonts from `@fontsource`, the icon-rail layout, `lib/format.ts`, `lib/stages.ts`, `api.ts`, and the shared table, form dialog, delete dialog, tags and fields.
- Phase 4 (2026-12-17): tables, record pages and forms for organizations, contacts (with the status filter) and deals; the timeline, activity form, follow-up Done box, and Edit and Delete on notes, calls and emails.
- Phase 5 (2026-12-17): the pipeline board with dnd-kit: drag across and within columns, keyboard dragging, totals that change before the save finishes, rollback with a message when the save fails, Add deal in each column.
- Phase 6 (2026-12-17): the dashboard: Midnight hero with the date, six figures and the revenue line chart; deals-won bars; pipeline by stage; funnel; follow-ups with Done; recent activity.
- Phase 7 (2026-12-17): `npm test` passes from a fresh copy with nothing running: 108 pytest, 48 Vitest and 29 Playwright tests. Every end-to-end test fails on any console error or warning, any failed request, and any request to another host. `npm run dev` from the fresh copy created and seeded its database. Checked by eye in Chrome against mockup C: dashboard, pipeline, the three tables, the record pages and the forms, with a clean console.
- `npm test` (2026-12-17): runs all three suites even when an earlier one fails, then fails if any did; checked by adding a failing test to each suite. Added to `AGENTS.md`.
- Mockup check (2026-12-17): compared the dashboard and pipeline with mockup C in Playwright at 1440 wide. Fixed: the Pipeline and Orgs rail icons now use the mockup's drawings; the revenue chart marks the current month with a dot and its full amount below it (the label was cut off at the right edge); the follow-ups list fills its panel, as tall as Recent activity, and scrolls; each pipeline column's Add deal button sits right under its last card, and the whole column takes drops; "expected" in column headers is in the body font with only the figure in mono. Left as is: headline figures keep "USD" after the amount (R46).
- Docs reorganized (2026-12-18): the MVP's intent and plan moved to `docs/changes/mvp/`, and `docs/spec.md` rewritten to describe the whole product as built, with the changes below and the review fixes brought in. Each later change gets its own folder in `docs/changes/`. No code changed.
- Checks (2026-12-18): `npm run check`, `npm run check:quick` and `npm run format`, with what they found fixed and no rule turned off. Frontend unit test coverage went from 27% to 93% of statements (84% of branches); the backend's is 97%. Two things work slightly differently: a form that's open no longer resets if its record is refreshed behind it, and a pipeline card's link covers the whole card, so Cmd-click works anywhere on it.
- Hooks (2026-12-18): a lefthook pre-commit hook (`lefthook.yml`) formats the staged files, then runs lint, types and gitleaks. Two Claude Code hooks in `.claude/hooks/`, set in `.claude/settings.json`: one runs `npm run check:quick` at the end of a turn and sends a failure back once, the other blocks edits to the env file and any shell command that names it.
- CI (2026-12-18): `.github/workflows/ci.yml` runs on every push to any branch. It scans git's history with gitleaks first, then runs `npm run check:quick` on Linux. The end-to-end tests are left out (changed 2026-12-19), so they only run locally, with `npm run check` or `npm test`. Not yet run on GitHub.
- Improving the harness (2026-12-18): `docs/IMPROVE.md` has the steps to follow at Deploy, after the review fixes and before the merge. `AGENTS.md` points to it.
- Subagents (2026-12-19): two Claude Code subagents in `.claude/agents/`, both on Sonnet. `reviewer` reviews a branch or commit with `docs/review.md`; a hook, `.claude/hooks/read-only-commands.mjs`, lets it run only the tests and commands that read. `ui-check` checks the running app in the browser against the brand skill and `docs/spec.md`, and another hook, `.claude/hooks/browser-files.mjs`, keeps its screenshots in `.playwright-mcp/`. If either hook fails to run, the command is blocked (`onFailure: block`, which needs Claude Code 2.1.295 or later).
- Spec split by area (2026-12-19): `docs/spec.md` is now a short summary with an index, and the detail is in `docs/specs/`, one file for each area. Only where it lives changed, and the requirement and concern numbers are the same. `AGENTS.md`, `docs/review.md` and the two subagents point to the area files. No code changed.
- Spec for sign-in, search and a user menu (2026-12-19, `docs/changes/multi-user/intent.md`): `docs/spec.md` and the area files describe the product with this change, with two new files, `accounts.md` and `search.md`. It is built now (next entries).
- Sign-in, shared records and the database (2026-12-19, `docs/changes/multi-user/plan.md`, phase 1): the sign-in screen, the token check on every `/api` route, who added and changed each record, refused saves when two people edit the same record, migrations, and a stand-in for Supabase Auth for the tests. The first run against a real Supabase project (phase 1, step 8) isn't recorded as done.
- Search, the user menu and the theme (2026-12-19, phases 2 and 3): a top bar on every page with the search box (`SearchBox.tsx`, `backend/app/search.py`) and the user menu (`UserMenu.tsx`), with Light, Dark or System, Change password and Sign out. The menu replaces the dark mode button in the left bar. In the sample data, a deal that has changed stage now counts as changed on the day of its last move.
- Dark mode (2026-12-18, `docs/changes/dark-mode/plan.md`): a toggle at the bottom of the left bar (since moved to the user menu), remembered in the browser and applied before the first paint. The dark colors are one block of tokens in `frontend/src/styles.css`; `frontend/src/lib/mode.ts` switches. Light mode was compared with screenshots from before the change, in 26 states, and matches apart from the toggle. Two dark mode contrast problems found while measuring are fixed with tokens of their own: the grey hint text in search boxes and fields (`--placeholder`), and the amount on a nearly full pipeline bar, which gets a dark backing (`--bar-label`). Screenshots of the dashboard and pipeline in both modes are in `docs/changes/dark-mode/`.

### Changes from the MVP's plan and original spec

- The backend test client uses `httpx2`, as Starlette now asks, instead of `httpx`.
- The board component is `features/pipeline/PipelineBoard.tsx`, not `Board.tsx`: Mac and Windows file systems ignore case, so `Board.tsx` clashes with `board.ts`.
- `frontend/src/types.ts` holds the API's record shapes, since every part of the app links records of every kind. `components/RecordLayout.tsx` holds the shape the three record pages share.
- When a save changes a deal to Won or Lost and also changes its close date, the typed date wins, the same way a typed probability does (concern 6). A deal created straight into Won or Lost with no close date gets today.
- A card lands where the pointer drops it (the card under the pointer decides), so cards of different heights don't shift the drop by one.
- Vite 8 won't start a second dev server for one project, so the test server passes `--bypass-lock`.
- Logging an activity from a deal fills in the deal only; the contact picker lists the deal's organization's contacts first.

## Review findings (2026-12-18)

Found by reviewing the branch against `main` with `docs/review.md`. Each was reproduced in a running copy, then fixed with a test. `npm test` now runs 114 pytest, 49 Vitest and 35 Playwright tests.

| Finding | Kind | State |
| --- | --- | --- |
| Pipeline: a card dropped below the last card in its own column went back to where it was (R31) | Important | Fixed: away from a card, the nearest card in the column decides the place |
| Deal form: choosing the contact's organization after the contact showed "No main contact" but saved the contact | Important | Fixed: the picker's value is set by the form. Same for the pickers in the activity and contact forms |
| When the API failed, record pages said the record didn't exist and tables said there were no records | Important | Fixed: they say the load failed; only a missing record is called missing |
| Moving a deal to Won or Lost with the close date cleared left it empty, so it never counted in won revenue (R13) | Nit | Fixed: it becomes today, unless another date is typed |
| An enormous deal value gave a 500 instead of an error on the field (R16) | Nit | Fixed: a limit of $10 billion, in the form and the backend |

## Review findings, second review (2026-12-18)

Found by a second review of the branch, uncommitted changes included, with `docs/review.md`. Each was reproduced in a scratch copy, then fixed with a test that failed before the fix. `npm test` now runs 121 pytest, 51 Vitest and 39 Playwright tests.

| Finding | Kind | State |
| --- | --- | --- |
| An activity logged in the same minute as a stage change appeared below it, because the form saved times without seconds (R27, criterion 5) | Important | Fixed: an untouched date and time keep their seconds |
| Deal form: changing the stage and changing it back replaced a probability set by hand with the stage's usual one (R11) | Important | Fixed: going back to the deal's own stage brings back its own probability |
| Clearing the close date of a deal already Won or Lost left it empty, so its revenue left the dashboard (R13) | Nit | Fixed: a closed deal keeps the date it had |
| Seeding wasn't one transaction: a failure partway lost the old data, and a failed first start left an app that was never seeded (R3, R4) | Nit | Fixed: it's all or nothing, and a database with no tables counts as new |
| Overlapping board moves: a late response could leave the board showing an old order, and simultaneous moves could leave gaps or duplicates in a column's places (R31) | Nit | Fixed: moves save one at a time, in order, and the backend lets one change finish before the next reads |

## Review findings, third review (2026-12-18)

Found by a third review of the branch, uncommitted changes included, with `docs/review.md`. Each was fixed with a test that failed before the fix. `npm test` now runs 128 pytest, 52 Vitest and 41 Playwright tests.

| Finding | Kind | State |
| --- | --- | --- |
| If the network dropped while the app was open, nothing loaded or saved until it came back, though the backend is on the same computer (R2) | Important | Fixed: requests go ahead whatever the browser says about the network |
| Revenue chart: with nothing won this month, the current month's label was drawn over the axis labels | Nit | Fixed: the label goes above the dot when the dot is near the axis |
| Clearing an activity's time saved it as midnight, so it dropped to the bottom of its day (concern 4) | Nit | Fixed: a cleared time means now, or the activity's own time when editing |
| A record number too large for SQLite gave a 500, so the page said the load failed instead of that there's no such record | Nit | Fixed: the backend refuses it as not a record number, and the page says there's no such record |

## Review findings, fourth review (2026-12-18)

Found by a fourth review of the branch, uncommitted changes included, with `docs/review.md`. Each was reproduced in Chrome on a scratch copy, then fixed with a test that failed before the fix. The suites now run 128 pytest, 52 Vitest and 44 Playwright tests.

| Finding | Kind | State |
| --- | --- | --- |
| A half-typed date was dropped and the form still said it saved: a new follow-up was lost, and a deal's close date was wiped (R16) | Important | Fixed: the form points out a date or time with a part missing, and a year that isn't four digits |
| Pipeline: Cmd-click on a card's name opened the deal in a new tab and in the board's own tab too | Nit | Fixed: only the new tab opens |

## Review findings, dark mode (2026-12-18)

Found by reviewing the `dark-mode` branch against `main` with `docs/review.md`. `npm run check` passed.

| Finding | Kind | State |
| --- | --- | --- |
| The dashboard's pipeline panel says expected revenue is "the darker part" of each bar, but in dark mode it's the brighter part | Important | Fixed: it says "the solid part", in both modes |
| In dark mode, a card dragged over another card has no visible edge, since both are black (concern 15) | Nit | Fixed: a dragged card turns Midnight in dark mode (`--card-lifted`), with an end-to-end test |
| The dark backing behind the pipeline bar amounts (`--bar-label`) and the hint text color (`--placeholder`) aren't in `docs/spec.md` | Nit | Fixed: both are in the spec's color tokens |

## Review findings, sign-in, search and the user menu (2026-12-19)

Found by reviewing the `multi-user` branch against `main` with `docs/review.md`. No Important findings. `npm run check` passed, with 368 pytest, 193 Vitest and 74 Playwright tests. The review didn't cover the Render region, changed after it, and nothing has run against Postgres or Supabase yet.

| Finding | Kind | State |
| --- | --- | --- |
| A sign-in token is accepted for up to 30 seconds after it expires, because the allowance for clock differences in `backend/app/people.py` covers expiry too | Nit | Open |
| `gitleaks-folder.toml` allows the publishable key in `frontend/dist`. Loosening a check needs the person's approval, and none is recorded | Nit | Open |
| The repo layout in `docs/specs/architecture.md` left out `settings.py`, `auth.ts` and `scripts/`. Found after the review, while following `docs/IMPROVE.md` | Nit | Fixed: all three are in the layout |

## Known limits

- Sample data is written relative to the day it was seeded (concern 9). Weeks later, follow-ups that were coming up become overdue and the charts drift. `npm run seed` brings it back.
- The stage colors come from the brand, and the dataviz palette check flags Marigold and Coral as close for normal vision, and the bright colors as low contrast on white. Every stage mark carries its stage name as a label, so stage never depends on color alone.
- `npm run seed` while the app is running works, but the open page shows old data until it's refreshed.

## Next

- Finish `docs/changes/multi-user/plan.md`: the run against Supabase with the checks by hand, then the merge and the deploy to Render.
- Check `npm install`, `npm run dev` and `npm run seed` on Linux and Windows. This was only run on a Mac.
- Use it by hand as a salesperson for a while, the way success criterion 8 in the MVP's intent asks; the automated tests and a check by eye are done, a longer session by a person isn't.
