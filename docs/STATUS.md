# Status

The MVP in `docs/plan.md` is built: all seven phases. What's left is the Linux and Windows check (see Next).

## How to run it

You need Node.js 24 or later, uv and, for the end-to-end tests, Google Chrome.

| Command | What it does |
| --- | --- |
| `npm install` | Once, after cloning. uv installs Python and the backend's packages by itself on first run |
| `npm run dev` | Starts the backend (port 8000) and the frontend. Open http://localhost:5173 |
| `npm run seed` | Deletes all data and loads fresh sample data. Works with the app stopped; if it's running, refresh the browser after |
| `npm test` | Runs pytest, then Vitest, then Playwright. All three run even if one fails, and it fails if any test fails. Needs nothing running |

The data lives in `data/accountable.db`, which git ignores. On first start, when the file doesn't exist, the backend creates it with the sample data. The tests use `data/e2e.db` and ports 8100 and 5273, so they never touch your data and can run beside `npm run dev`.

## Done

- `docs/intent.md` refined with the user's answers (2026-12-14): what happens to linked records on delete, the usual probability for each stage, required fields, close date set when a deal is won or lost, the dashboard charts covering the last 12 months, activities linked to a contact, a deal or both, and a combined timeline on the organization page.
- `docs/spec.md` written (2026-12-14): 12 concerns with proposed answers, requirements R1 to R48, and the design.
- Three mockups in `docs/mockups/` (2026-12-14); mockup C "Midnight hero" chosen by the user and recorded in the spec.
- `docs/plan.md` written (2026-12-17): files that change, seven phases, risks, and proof.
- Phase 1 (2026-12-17): root `package.json` with npm workspaces and the `dev`, `seed` and `test` scripts, `pyproject.toml` with uv, the Vite React app, Playwright config.
- Phase 2 (2026-12-17): the backend in `backend/app/`: tables with checks and cascades, validation with plain-word errors, routes for organizations, contacts, deals (stage rules, board moves), activities and the dashboard, sample data, seeding on first start.
- Phase 3 (2026-12-17): brand tokens in `frontend/src/styles.css`, fonts from `@fontsource`, the icon-rail layout, `lib/format.ts`, `lib/stages.ts`, `api.ts`, and the shared table, form dialog, delete dialog, tags and fields.
- Phase 4 (2026-12-17): tables, record pages and forms for organizations, contacts (with the status filter) and deals; the timeline, activity form, follow-up Done box, and Edit and Delete on notes, calls and emails.
- Phase 5 (2026-12-17): the pipeline board with dnd-kit: drag across and within columns, keyboard dragging, totals that change before the save finishes, rollback with a message when the save fails, Add deal in each column.
- Phase 6 (2026-12-17): the dashboard: Midnight hero with the date, six figures and the revenue line chart; deals-won bars; pipeline by stage; funnel; follow-ups with Done; recent activity.
- Phase 7 (2026-12-17): `npm test` passes from a fresh copy with nothing running: 108 pytest, 48 Vitest and 29 Playwright tests. Every end-to-end test fails on any console error or warning, any failed request, and any request to another host. `npm run dev` from the fresh copy created and seeded its database. Checked by eye in Chrome against mockup C: dashboard, pipeline, the three tables, the record pages and the forms, with a clean console.
- `npm test` (2026-12-17): runs all three suites even when an earlier one fails, then fails if any did; checked by adding a failing test to each suite. Added to `AGENTS.md`.
- Mockup check (2026-12-17): compared the dashboard and pipeline with mockup C in Playwright at 1440 wide. Fixed: the Pipeline and Orgs rail icons now use the mockup's drawings; the revenue chart marks the current month with a dot and its full amount below it (the label was cut off at the right edge); the follow-ups list fills its panel, as tall as Recent activity, and scrolls; each pipeline column's Add deal button sits right under its last card, and the whole column takes drops; "expected" in column headers is in the body font with only the figure in mono. Left as is: headline figures keep "USD" after the amount (R46).

### Changes from the plan and spec

- The backend test client uses `httpx2`, as Starlette now asks, instead of `httpx`.
- The board component is `features/pipeline/PipelineBoard.tsx`, not `Board.tsx`: Mac and Windows file systems ignore case, so `Board.tsx` clashes with `board.ts`.
- `frontend/src/types.ts` holds the API's record shapes, since every part of the app links records of every kind. `components/RecordLayout.tsx` holds the shape the three record pages share.
- When a save changes a deal to Won or Lost and also changes its close date, the typed date wins, the same way a typed probability does (concern 6). A deal created straight into Won or Lost with no close date gets today.
- A card lands where the pointer drops it (the card under the pointer decides), so cards of different heights don't shift the drop by one.
- Vite 8 won't start a second dev server for one project, so the test server passes `--bypass-lock`.
- Logging an activity from a deal fills in the deal only; the contact picker lists the deal's organization's contacts first.

## Known limits

- Sample data is written relative to the day it was seeded (concern 9). Weeks later, follow-ups that were coming up become overdue and the charts drift. `npm run seed` brings it back.
- "Today" is the computer's local date, and times are stored without a time zone (concern 10). This needs revisiting for Render and Supabase.
- No migrations (concern 12): changing a table means `npm run seed`, which wipes the data.
- The stage colors come from the brand, and the dataviz palette check flags Marigold and Coral as close for normal vision, and the bright colors as low contrast on white. Every stage mark carries its stage name as a label, so stage never depends on color alone.
- `npm run seed` while the app is running works, but the open page shows old data until it's refreshed.

## Next

- Check `npm install`, `npm run dev` and `npm run seed` on Linux and Windows. This was only run on a Mac.
- Use it by hand as a salesperson for a while, the way success criterion 8 asks; the automated tests and a check by eye are done, a longer session by a person isn't.
