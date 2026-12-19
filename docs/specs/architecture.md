# Spec: Architecture

Part of the spec. `docs/spec.md` has the summary and the index. How the app starts, its ports and its environment variables are in `running.md`.

## Repo layout

The code is grouped by part of the app, not by kind of file. The CRM is one part; later parts such as ERP get folders next to it and share the database setup, layout and components. Logic is plain functions next to the routes or components that use it, with no separate service or repository layer.

```
package.json            npm scripts, workspaces: ["frontend"]
pyproject.toml, uv.lock backend dependencies
playwright.config.ts    starts the app for the end-to-end tests
backend/
  app/
    main.py             FastAPI app, routes under /api, first-start seeding, plain-word errors
    db.py               database path, engine, transactions, today() and now()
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
  lib/                  money, dates, stages and their colors
  components/           layout, data table, record page layout, form and delete dialogs, fields, tags
  features/             organizations, contacts, deals, activities, pipeline, dashboard
  *.test.ts(x)          Vitest, next to the file they test
e2e/                    Playwright Test
data/                   the SQLite files (git ignored)
```

## Data model (SQLite through SQLAlchemy Core)

Every table also has an integer key `id`, `created_at` and `updated_at`.

| Table | Columns |
| --- | --- |
| **organizations** | `name` not null, `website`, `industry`, `notes` |
| **contacts** | `name` not null, `email`, `phone`, `job_title`, `organization_id` (on delete set null), `status` not null in (lead, qualified, customer) |
| **deals** | `name` not null, `organization_id` (on delete set null), `contact_id` (on delete set null), `stage` not null in (new, qualified, proposal, negotiation, won, lost), `value_cents` integer not null >= 0, `probability` integer not null 0 to 100, `close_date`, `position` integer not null (place in its column, 0 at the top) |
| **activities** | `type` not null in (note, call, email, stage_change), `contact_id` (on delete cascade), `deal_id` (on delete cascade), `description` not null, `occurred_at` not null, `follow_up_date`, `done` not null default false. A check makes sure at least one of `contact_id` and `deal_id` is set |

- Foreign keys are switched on for every connection, and the delete rules (R18 to R20) live in the database. The cascade on both of an activity's keys means it goes when either its contact or its deal goes.
- Money is stored in whole cents so totals never pick up rounding errors. The $10 billion limit on a deal keeps totals exact in SQLite and the browser. Expected revenue is rounded half up to whole cents for each deal, then added up.
- Every change runs in one transaction that waits for any other writer before it first reads. A stage change saves the stage, probability, close date, board places and timeline entry together, so a failed save leaves nothing half done, and places in a column never have gaps or duplicates.

## API

All under `/api`, JSON in and out. Lists return every row, because one user's data is small enough to search and sort in the browser.

| Method and path | What it does |
| --- | --- |
| `GET /health` | Says the backend is up |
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

Errors: 404 for a missing record; 409 for changing a stage-change entry; 422 for invalid input, with the field and a plain-word message for each problem, including a link to a record that no longer exists and a record number too large to be one.

The backend works out the dashboard's figures and the `late` and `overdue` flags. The pipeline applies the same stage, late and expected-revenue rules in the browser (`features/pipeline/board.ts`), so it can show a move before it's saved; the backend's answer then replaces it.

## Frontend

**Libraries**

- React Router for the pages
- TanStack Query for fetching, caching and refreshing after each change, and for the board's instant update
- TanStack Table for search, sort and the table layout
- dnd-kit for the pipeline, including keyboard dragging
- Recharts for the line, bar and funnel charts. The open-pipeline bars are plain HTML and CSS
- React Hook Form with Zod for the forms and their checks
- Radix UI for dialogs and the Done checkbox, so focus and keyboard work properly. Dropdowns are the browser's own
- sonner for the short messages after a save
- `@fontsource` packages for the fonts, and lucide-react for icons

Styling uses CSS Modules. Every color, radius and shadow comes from a variable in `styles.css`. Dark mode gives the same variables other values in one block of that file, so no component has dark mode styles of its own. The choice of mode is kept in the browser's local storage and applied before the page is first drawn.

**Pages and addresses**

| Address | Page |
| --- | --- |
| `/` | Dashboard |
| `/pipeline` | Pipeline board |
| `/deals`, `/deals/:id` | Deals table, deal page |
| `/contacts`, `/contacts/:id` | Contacts table, contact page |
| `/organizations`, `/organizations/:id` | Organizations table, organization page |

## Testing

`AGENTS.md` says when to run the tests and the other checks.

- **Backend (pytest, `backend/tests/`):** each test runs on a fresh temporary database, with "today" fixed. Covers the database rules, validation, every route, stage changes, board moves, deletes, late and overdue, each dashboard figure, the sample data and the first start.
- **Frontend (Vitest):** money and date formatting, stages, the board's moves and totals, the forms' rules, table search and sort, the delete messages, the mode toggle and its default, and each page run against a stand-in for the API.
- **End to end (Playwright Test with the installed Google Chrome, `e2e/`):** starts both servers on a freshly seeded test database and uses each section the way a salesperson would, including dragging, deleting, a restart, failed loads, a dropped network, and switching to dark mode and finding it still on after a reload. Every test fails on any console error or warning, any failed request it didn't expect, and any request to another host (R2, R48).

Passing tests is necessary, but it isn't enough: someone also uses a change in a real browser, with the console open, before it's called done.
