# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design. The stack is in `docs/TECH_STACK.md` and the look follows the brand skill (`.claude/skills/brand/SKILL.md`). Where the intent left a choice open, this spec makes one and says so.

## Concerns

Points where the intent is open, could be read two ways, or clashes with something else. Each one has a proposed answer that the rest of the spec uses. Change any of them before the plan is written.

1. **Fonts and "no internet".** The brand fonts come from Google Fonts, but the app has to work offline. Proposal: bundle them with the `@fontsource` packages instead of loading them from Google.
2. **Six stages, five brand colors.** The brand gives a color order for up to five things side by side, and the pipeline has six stages. Proposal: the open stages use the brand order (New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean), Won uses Midnight and Lost uses Raspberry. Late deals also use Raspberry, but as a "Late" tag with a label, so they can't be confused with Lost.
3. **The sales funnel.** The intent wants "how much value reaches each stage", but the data doesn't record how far a Lost deal got before it was lost, apart from its stage-change history. Proposal: the funnel counts each open or Won deal in its current stage and in every stage before it, and leaves Lost deals out. It does not rebuild the history from stage-change entries.
4. **Activity date or date and time.** The intent says an activity has "when it happened". A date alone can't put several entries from the same day in order, and stage-change entries happen at a precise moment. Proposal: activities store a date and time. The form shows a date and an optional time, which defaults to now.
5. **Stage-change entries.** The intent says activities can be edited and deleted, but stage-change entries are written by the app. Proposal: they're a fifth activity type, "stage change", linked to the deal only. They can't be edited or deleted by hand, they're never counted as follow-ups, and they're deleted with their deal.
6. **A probability typed in the same save as a stage change.** The intent says a deal takes its new stage's probability when it moves, and a probability set by hand is kept until the stage changes. If one save in the edit form changes both, the probability typed by hand wins.
7. **Where a deal goes on the board when its stage changes from a form or a table.** Only a drag says where. Proposal: it goes to the top of its new column. A new deal also starts at the top of its column.
8. **A deal's main contact from another organization.** Nothing stops it. Proposal: the contact picker lists the deal's organization's contacts first, but any contact is allowed.
9. **Sample data gets old.** The sample data is written relative to the day `npm run seed` (or the first start) runs, so the charts and follow-ups look current that day. Weeks later, "due soon" follow-ups become overdue and the charts drift. That's expected; `npm run seed` brings it back.
10. **"Today" and time zones.** Everything runs on one computer, so "today" is the computer's local date, for both late deals and overdue follow-ups. The backend stores times without a time zone, in local time. This needs revisiting when the app moves to Render and Supabase.
11. **Deleting a contact also deletes some deal history.** An activity linked to both a contact and a deal goes when either goes, as agreed. That means deleting a contact removes entries from a deal's timeline. The delete dialog says how many activities will go, so it's never a surprise.
12. **No migrations.** The backend creates the tables when the database file is new. Changing a table later means `npm run seed`, which wipes the data. That's fine for one user on the MVP. A migration tool is for the Supabase move.

## Requirements

Numbered so the plan and tests can refer to them.

### Running it

- **R1.** `npm run dev` starts the backend and the frontend together on Mac, Linux and Windows, and prints the address to open. It needs Node.js 24 or later and uv, and nothing else installed by hand. `docs/STATUS.md` says how to run it.
- **R2.** The app works with no internet connection: no fonts, scripts or images from the web.
- **R3.** When the database file doesn't exist, the backend creates it and fills it with the sample data.
- **R4.** `npm run seed` deletes all data and fills the database with fresh sample data. It works while the app is stopped; it doesn't need the app running.
- **R5.** Every change is saved to the database when it's made. A browser refresh or a restart shows it.
- **R6.** `npm test` runs the frontend, backend and end-to-end tests against a database of their own, and fails if any test fails. It never touches the user's data and needs nothing else running.

### Records

- **R7.** Organization: name (required), website, industry, notes.
- **R8.** Contact: name (required), email, phone, job title, organization (optional), status (lead, qualified or customer; defaults to lead).
- **R9.** Deal: name (required), organization (optional), main contact (optional), stage (required; New, Qualified, Proposal, Negotiation, Won or Lost), value in US dollars (required, zero or more, whole cents), probability of close (0 to 100 percent), close date (optional), and its place in its pipeline column.
- **R10.** Activity: type (note, call, email, or stage change written by the app), contact and/or deal (at least one), description (required), date and time (required), follow-up date (optional), done (yes or no, only meaningful with a follow-up date).
- **R11.** The usual probabilities are New 10%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%. A new deal starts with its stage's usual probability unless one is typed. When a deal's stage changes, its probability becomes the new stage's usual one, except as in concern 6.
- **R12.** When a deal's stage changes, by a drag, a form or anything else, the app writes a stage-change activity on the deal, such as "Moved from Proposal to Negotiation", dated now.
- **R13.** When a deal moves to Won or Lost, its close date becomes today. It can be edited after. The contact's status doesn't change.
- **R14.** A deal is late when its stage is New, Qualified, Proposal or Negotiation and its close date is before today.
- **R15.** A follow-up is overdue when it isn't done and its date is before today, and upcoming when it isn't done and its date is today or later.
- **R16.** Validation happens in the backend, and the forms show the same rules before saving: required fields, a valid email if one is given, a valid website address if one is given, value zero or more, probability 0 to 100, and an activity with at least one of contact or deal. An error says which field and why, in plain words.

### Deleting

- **R17.** Every delete asks first, in a dialog that names the record and says what will happen to linked records, with counts. For example: "Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept, with no organization."
- **R18.** Deleting an organization keeps its contacts and deals and clears their organization.
- **R19.** Deleting a contact deletes every activity linked to it, including ones also linked to a deal, and clears it as main contact on its deals.
- **R20.** Deleting a deal deletes every activity linked to it, including ones also linked to a contact, and its stage-change entries.

### Tables (Organizations, Contacts, Deals)

- **R21.** Each table has a search box that matches any shown text column as you type, columns sorted by clicking their headings (click again to reverse), an "Add" button, and Edit and Delete on each row. Clicking a row opens the record's page.
- **R22.** Organizations table: name, industry, website, number of contacts, number of open deals, value of open deals.
- **R23.** Contacts table: name, organization, job title, email, phone, status. A status filter (All, Lead, Qualified, Customer) sits next to the search box and shows a count for each.
- **R24.** Deals table: name, organization, main contact, stage, value, probability, close date. Late deals show a "Late" tag next to the close date.

### Record pages

- **R25.** Organization page: its details, its contacts, its deals, and a timeline of every activity on any of its contacts or deals, newest first. Edit and Delete buttons.
- **R26.** Contact page: their details, a link to their organization, their deals as main contact, and their timeline, newest first. A "Log activity" button. Edit and Delete buttons.
- **R27.** Deal page: its details (stage, value, probability, expected revenue, close date, organization, main contact, Late tag if late), and its timeline, newest first, with its stage-change entries. A "Log activity" button. Edit and Delete buttons.
- **R28.** A timeline entry shows its type, description, date and time, the contact and/or deal it's linked to (as links, leaving out the page it's on), and its follow-up date with a "Done" checkbox, marked overdue if it is. Notes, calls and emails have Edit and Delete; stage-change entries don't.
- **R29.** "Log activity" from a contact or deal opens a form with that contact or deal already filled in. The other link can be added. From a contact, the deal picker lists that contact's deals first.

### Pipeline

- **R30.** One column per stage, in the order New, Qualified, Proposal, Negotiation, Won, Lost. Each card shows the deal's name, organization, value, probability and close date, and a "Late" tag if late. Clicking a card opens the deal's page.
- **R31.** Dragging a card to another column changes its stage (with R11 to R13). Dragging within a column changes its place. A card can be dropped at any place in a column and stays there, after a refresh too. The card moves on screen at once, and goes back with an error message if saving fails.
- **R32.** The board's header shows the total value and expected revenue (value times probability) of the open deals, meaning the deals not Won or Lost. Each column's header shows its number of deals, total value and expected revenue. All figures change as soon as a card moves, before the save has finished.
- **R33.** Each column has an "Add deal" button that opens the new-deal form with that stage set.
- **R34.** Dragging also works with the keyboard, as the drag-and-drop library allows.

### Dashboard

- **R35.** The dashboard is the landing page.
- **R36.** Headline figures: open pipeline value, open expected revenue, revenue won this month, deals won this month, the number of overdue follow-ups, and revenue won in the last 12 months.
- **R37.** A line chart of revenue won per month and a bar chart of deals won per month, over the last 12 months including the current one. A deal counts in the month of its close date. Months with nothing show zero.
- **R38.** A pipeline visual: the open stages side by side, each with its number of deals, total value and expected revenue.
- **R39.** A sales funnel: value reaching each stage from New to Won, as in concern 3.
- **R40.** Recent activity: the 10 latest activities of every type, stage changes included, each linking to its contact or deal.
- **R41.** Follow-ups: overdue ones first (oldest first), then upcoming ones (soonest first), each with its description, linked contact or deal, date, and a "Done" checkbox. Ticking it takes the follow-up off the list.
- **R42.** Every figure matches the data, and changes made elsewhere show the next time the dashboard opens.

### Sample data

- **R43.** About 12 organizations across at least 6 industries; about 40 contacts at every status, a few with no organization; about 35 deals at every stage, including Won and Lost deals with close dates spread over the last 12 months, open deals closing over the next months, and at least 4 late deals; about 120 activities of every type, with stage-change entries matching each deal's stage, at least 5 overdue follow-ups, at least 5 due in the next week, and some done. Names are invented and realistic. All dates are relative to the day the seed runs.

### Look and feel

- **R44.** Follows the brand skill, which takes priority over general design advice: Instrument Sans for headings and body, Instrument Serif only for an accent such as the dashboard greeting, JetBrains Mono for money, numbers in tables and dates. Light mode, page `#F0F4F5`, white rounded panels with no outline, no border on one edge of a panel, no line across the top of the page, little or no gradient.
- **R45.** Designed for laptop and desktop screens from 1280 pixels wide. No phone layout.
- **R46.** Money always shows its currency, as in "$48,500 USD" in headline figures and "$48,500" in table cells under a heading that says "Value (USD)".
- **R47.** Labels are short and plain, with no exclamation marks. Empty lists say what's missing and how to add it, such as "No deals yet. Add one from the Pipeline."
- **R48.** No errors in the browser console on any screen.

## Design

### Overview

```
Browser  --->  Vite dev server (frontend, port 5173)
                 | /api/* proxied
                 v
               FastAPI (backend, port 8000)  --->  SQLite file data/accountable.db
```

`npm run dev` uses `concurrently` to start `uv run uvicorn` for the backend and `vite` for the frontend. Vite proxies `/api` to the backend, so the browser only talks to one address. The database path comes from the `ACCOUNTABLE_DB` environment variable and defaults to `data/accountable.db`, which git ignores. The tests set it to a database of their own.

### Repo layout

```
package.json            npm scripts, workspaces: ["frontend"]
pyproject.toml, uv.lock backend dependencies
backend/
  app/
    main.py             FastAPI app, routers, startup creates and seeds the database
    db.py               engine, metadata, tables (SQLAlchemy Core)
    schemas.py          Pydantic request and response models
    routers/            organizations, contacts, deals, activities, dashboard
    services/           stage changes, deletes, dashboard figures
    seed.py             sample data, also run by `npm run seed`
  tests/                pytest
frontend/
  src/
    api/                fetch functions and TanStack Query hooks
    pages/              Dashboard, Organizations, Contacts, Deals, Pipeline, and a page per record
    components/         layout, data table, forms, dialogs, timeline, charts, board
    lib/                money, dates, stage colors and probabilities
  tests use Vitest
e2e/                    Playwright Test, starts the app with its own database
data/                   the SQLite file (git ignored)
```

### Data model (SQLite through SQLAlchemy Core)

Foreign keys are switched on for every connection (`PRAGMA foreign_keys = ON`), and the delete rules live in the database where they can.

**organizations**: `id` integer key, `name` text not null, `website` text, `industry` text, `notes` text, `created_at`, `updated_at`.

**contacts**: `id`, `name` not null, `email`, `phone`, `job_title`, `organization_id` references organizations on delete set null, `status` text not null in (lead, qualified, customer), `created_at`, `updated_at`.

**deals**: `id`, `name` not null, `organization_id` references organizations on delete set null, `contact_id` references contacts on delete set null, `stage` text not null in (new, qualified, proposal, negotiation, won, lost), `value_cents` integer not null >= 0, `probability` integer not null 0 to 100, `close_date` date, `position` integer not null (place in its column, 0 at the top), `created_at`, `updated_at`.

**activities**: `id`, `type` text not null in (note, call, email, stage_change), `contact_id` references contacts on delete cascade, `deal_id` references deals on delete cascade, `description` text not null, `occurred_at` datetime not null, `follow_up_date` date, `done` boolean not null default false, `created_at`, `updated_at`. A check makes sure at least one of `contact_id` and `deal_id` is set.

Money is stored in whole cents so totals never pick up rounding errors. The cascade on both foreign keys gives R19 and R20: an activity linked to both goes when either goes.

Stage-change entries, moving deals on the board and setting the close date on Won or Lost all happen in one transaction in `services/`, so a failed save leaves nothing half done.

### API

All under `/api`, JSON in and out. Lists return every row, because one user's data is small enough to search and sort in the browser. Errors use FastAPI's usual shape: 404 for a missing record, 422 with the field and message for invalid input.

| Method and path | What it does |
| --- | --- |
| `GET/POST /organizations` | List with contact and open-deal counts and open value; create |
| `GET/PUT/DELETE /organizations/{id}` | One with its contacts, deals and combined timeline; update; delete |
| `GET /organizations/{id}/delete-impact` | Counts for the delete dialog |
| `GET/POST /contacts` | List, `?status=` optional; create |
| `GET/PUT/DELETE /contacts/{id}` | One with organization, deals and timeline; update; delete |
| `GET /contacts/{id}/delete-impact` | Counts for the delete dialog |
| `GET/POST /deals` | List with organization and contact names and a `late` flag; create |
| `GET/PUT/DELETE /deals/{id}` | One with timeline; update (applies R11 to R13 if the stage changes); delete |
| `GET /deals/{id}/delete-impact` | Counts for the delete dialog |
| `POST /deals/{id}/move` | Body `{stage, position}`: moves the deal on the board, renumbers both columns, applies R11 to R13 if the stage changed |
| `GET/POST /activities` | List, `?contact_id=`, `?deal_id=` optional; create (not of type stage change) |
| `PUT/DELETE /activities/{id}` | Update or delete a note, call or email; stage-change entries return 409 |
| `PATCH /activities/{id}/done` | Body `{done}` |
| `GET /dashboard` | Headline figures, 12 months of won revenue and count, pipeline by stage, funnel, 10 latest activities, follow-ups |

`today` for the dashboard and late flags is the computer's local date. The backend works it out, so the figures come from one place.

### Frontend

**Libraries**, chosen as popular and well supported over hand-rolled code:

- React Router for the pages
- TanStack Query for fetching, caching and refreshing after each change, and for the board's instant update before a save finishes (optimistic update, rolled back on error)
- TanStack Table for search, sort and the table layout
- dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) for the pipeline, including keyboard dragging
- Recharts for the line, bar and funnel charts
- React Hook Form with Zod for the forms and their checks
- Radix UI primitives for dialogs, dropdowns and the checkbox, so focus and keyboard work properly
- `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` for offline fonts
- lucide-react for icons

**Pages and addresses**

| Address | Page |
| --- | --- |
| `/` | Dashboard |
| `/organizations`, `/organizations/:id` | Organizations table, organization page |
| `/contacts`, `/contacts/:id` | Contacts table, contact page |
| `/deals`, `/deals/:id` | Deals table, deal page |
| `/pipeline` | Pipeline board |

Adding and editing happen in a dialog over the current page, so the user doesn't lose their place. After saving, the dialog closes, the lists refresh and a short message confirms it ("Deal saved").

**Shared pieces**: a data table (search, sort, row actions), a record form per kind, a delete dialog that loads the delete-impact counts, a timeline, an activity form, a money and date formatter, and a stage badge.

### Visual design

Following the brand skill.

**Chosen mockup: C, "Midnight hero"** (`docs/mockups/mockup-c.html` and `mockup-c.png`), chosen by the user on 2026-12-14 from three mockups of the dashboard and pipeline. The user didn't give reasons. What sets C apart from A and B:

- One dark Midnight panel per page carries the most important view: the dashboard opens with it, and the pipeline's totals sit in a Midnight strip. Everything else stays light, so the app is still light mode.
- A narrow white icon bar on the left instead of a dark sidebar leaves more width for the board's six columns.
- The pipeline columns are tinted in their stage color, so the stage is clear at a glance without colored headers.
- The open stages on the dashboard show value and expected revenue in one bar each, and the funnel is drawn as a real funnel.

The build follows `mockup-c.png` for these two screens, and the other pages take the same layout, panels and type. The mockups' figures come from made-up data in `docs/mockups/data.js`; the app's come from the database.

**Layout.** A narrow white bar on the left, about 96 pixels wide, with the logo (a Midnight rounded square with a Sea Green "A") and the five sections as an icon with a short label under it: Dashboard, Pipeline, Deals, Contacts, Orgs. The current section shows as a rounded shape in the page color behind its icon and label, not a line on one edge. The main area has the page background `#F0F4F5`, a page title in Instrument Sans, and white rounded panels (12 pixel corners, a soft shadow, no outline) with generous space between them.

**Color tokens**

| Token | Value | Use |
| --- | --- | --- |
| `--page` | `#F0F4F5` | Page background |
| `--panel` | `#FFFFFF` | Panels, cards, dialogs |
| `--ink` | `#073B4C` | Text, the dashboard's hero panel, the pipeline's header strip |
| `--ink-muted` | Midnight at about 65% | Secondary text |
| `--sea-green` | `#06D6A0` | Primary buttons (Midnight text), New stage, charts |
| `--marigold` | `#FFC145` | Qualified stage, lead status, charts |
| `--coral` | `#F78C6B` | Proposal stage, charts |
| `--cerulean` | `#118AB2` | Negotiation stage, qualified status, links, info (white text) |
| `--raspberry` | `#EF476F` | Lost stage, Late tag, overdue, delete buttons (white text) |
| `--sea-green-ink`, `--marigold-ink` | Darker shades with at least 4.5:1 contrast on white | Small text in those colors |

Won uses Midnight with white text. Customer status uses Sea Green, lead Marigold and qualified Cerulean, as filled rounded tags. Tag text in Sea Green or Marigold uses the darker "ink" shades or Midnight, never the bright color on white.

**Type.** Instrument Sans for everything except: JetBrains Mono for money, percentages, counts and dates in tables, cards and figures, so digits line up; Instrument Serif for one accent line on the dashboard (for example the date, "Monday, 14 December").

**Dashboard.** At the top, a wide Midnight hero panel with large rounded corners. On its left, the date in Instrument Serif in white ("Monday, 14 December"), "How sales are going" under it in Sea Mist, and six figures in two columns: open pipeline, expected revenue, won this month, deals won this month, overdue follow-ups (its number in a light Raspberry) and won in the last 12 months. Labels are Sea Mist, numbers white in JetBrains Mono. On its right, the 12-month revenue-won line chart: a Sea Green line with a light Sea Green fill under it on the dark panel, faint grid lines, and the current month's figure next to its point.

Below it, three white panels in a row: deals won per month (Cerulean bars, the current month in Sea Green, the count above each bar); open pipeline by stage (one bar per open stage in its color, a light part for the value and a solid part for the expected revenue, with the deal count beside the stage name and the value at the end of the bar); and the sales funnel, drawn as a funnel in the stage colors from New to Won, with each stage's name and value beside it.

At the bottom, Follow-ups and Recent activity side by side. Each follow-up has a date block on its left (day number and month, or "Overdue" on a Raspberry block when it's late), its description, its contact and deal, and a checkbox on the right. Recent activity is a timeline with a colored dot for each type (call Marigold, email Cerulean, note Coral, stage change Sea Green), the description, and its link and time under it. Charts have tooltips with exact figures in USD.

**Pipeline.** At the top, a Midnight strip with large rounded corners: the page title "Pipeline" in white, then open deals, open value and expected revenue (Sea Mist labels, white mono numbers), and the Add deal button in Sea Green on the right. Below it, six columns side by side, scrolling sideways if the screen is narrow. Each column is a rounded panel tinted in its stage color (about 16% of it on the page color; Won uses a Midnight tint), with a header of stage name and count, total value, and expected revenue in muted text. Cards are white and rounded: deal name, organization, value in mono, a Raspberry "Late" tag when late, then probability and close date in muted mono. A dragged card tilts slightly and lifts with a stronger shadow. Each column ends with an "Add deal" button.

**Tables.** White panel, search box and Add button above, header row in muted Midnight, rows with plenty of height, alternating row shading instead of lines, sort arrows on the sorted column, Edit and Delete as icon buttons with labels for screen readers.

**Record pages.** A header panel with the name, key facts and Edit and Delete; then two columns, details and linked records on the left, the timeline on the right. Each timeline entry has an icon for its type, the description, the date and the links. Overdue follow-ups show a Raspberry "Overdue" tag.

Mockups A and B stay in `docs/mockups/` for reference only.

## Testing

- **Backend (pytest):** the delete rules (R18 to R20), stage changes (R11 to R13 and the stage-change entry), board moves and renumbering, late and overdue rules with a fixed "today", validation, and each dashboard figure against a small known data set.
- **Frontend (Vitest):** money and date formatting, stage probabilities, the board's optimistic totals, the activity form's "at least one link" rule, table search and sort.
- **End to end (Playwright Test with the installed Google Chrome):** starts both servers on a test database seeded fresh, then: land on the dashboard with figures and charts; add, search, sort, edit and delete in each table; filter contacts by status; drag a card to another column and within a column, refresh and check it stayed, and check the totals and the deals table; add a deal from a column; log an activity with a follow-up and see it on the timeline and dashboard; mark it done; move a deal to Won and see the close date and dashboard change; each delete dialog's message and outcome; no console errors on any page.
- Success criterion 8 is a person, not a test: someone uses the app end to end in a real browser before it's called done.

## Out of scope

As in the intent: sign-in, accounts or several users; dark mode or a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the stages; import or export.
