# Spec: Accountable

This describes the whole product as it stands today: what it's for, what it does and how it's built. It's the authority on what Accountable should do, and a change that alters the product updates it. The stack is in `docs/TECH_STACK.md` and the look follows the brand skill (`.claude/skills/brand/SKILL.md`).

The numbers are permanent, because code comments and tests cite them: `R13` is a requirement below, and `concern 6` is number 6 under Design decisions. New ones go at the end of the numbering and old numbers aren't reused. A test that cites a "criterion" means a success criterion in `docs/changes/mvp/intent.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system. Today it's a complete sales CRM for one salesperson, who uses it every day on their own computer. It will grow into a full Business OS, including ERP. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, recent activity, and the follow-ups that are overdue or coming up.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by dragging.
- **Deals**: the potential sales, with their stage, value and close date.
- **Contacts**: the people we deal with, including leads and customers.
- **Organizations**: the companies we do business with.

It keeps four kinds of record: organizations, contacts, deals and activities. An organization has many contacts and deals. A lead is a contact with the lead status, so there's no separate list of leads. An activity is something that happened, or needs to happen, with a contact or a deal.

## Requirements

### Running it

- **R1.** `npm run dev` starts the backend and the frontend together with one command that works on Mac, Linux and Windows. The app opens at http://localhost:5173. It needs Node.js 24 or later and uv, after `npm install` once. `docs/STATUS.md` says how to run it.
- **R2.** The app works with no internet connection: no fonts, scripts or images from the web. If the network drops while it's open, it goes on loading and saving, because the backend is on the same computer.
- **R3.** When the database is new, the backend creates it and fills it with the sample data. New means it has no tables, so a first start that was cut short is seeded by the next one. An existing database is left alone.
- **R4.** `npm run seed` deletes all data and loads fresh sample data. It doesn't need the app running. It's all or nothing: if it fails partway, the old data is still there.
- **R5.** Every change is saved to the database when it's made. A browser refresh or a restart shows it.
- **R6.** `npm test` runs the backend, frontend and end-to-end tests in that order, even when an earlier suite fails, and fails if any test fails or the backend's or frontend's unit tests cover less than 80%. The tests use databases and ports of their own, so they never touch the user's data, and they need nothing else running.

### Records

- **R7.** Organization: name (required), website, industry, notes.
- **R8.** Contact: name (required), email, phone, job title, organization (optional), status (lead, qualified or customer; defaults to lead).
- **R9.** Deal: name (required), organization (optional), main contact (optional), stage (required; New, Qualified, Proposal, Negotiation, Won or Lost), value in US dollars (required, from zero to $10 billion, whole cents), probability of close (a whole number, 0 to 100 percent), close date (optional, expected or actual), and its place in its pipeline column.
- **R10.** Activity: type (note, call, email, or stage change written by the app), contact and/or deal (at least one), description (required), date and time (required), follow-up date (optional), done (yes or no, only meaningful with a follow-up date).
- **R11.** The usual probabilities are New 10%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%. A new deal starts with its stage's usual probability unless one is typed. When a deal's stage changes, its probability becomes the new stage's usual one, except as in concern 6. In the deal form, changing the stage and then changing it back brings back the deal's own probability.
- **R12.** When an existing deal's stage changes, by a drag or in the form, the app writes a stage-change activity on the deal, such as "Moved from Proposal to Negotiation", dated now.
- **R13.** When a deal moves to Won or Lost, its close date becomes today, unless the same save gives it a different date. A deal created as Won or Lost with no close date gets today. The date can be edited after, but a Won or Lost deal always has one: clearing it keeps the date it had. The contact's status doesn't change.
- **R14.** A deal is late when its stage is New, Qualified, Proposal or Negotiation and its close date is before today.
- **R15.** A follow-up is overdue when it isn't done and its date is before today, and upcoming when it isn't done and its date is today or later.
- **R16.** The backend validates everything, and the forms check the same rules before saving: required fields, a valid email and a valid website address if given, the limits on value and probability in R9, and at least one of contact or deal on an activity. The forms also point out a half-typed date or time, and a year that isn't four digits, so neither is saved as no date. An error says which field and why, in plain words.

### Deleting

- **R17.** Every delete asks first, in a dialog that names the record and says what will happen to linked records, with counts. For example: "Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept, with no organization."
- **R18.** Deleting an organization keeps its contacts and deals and clears their organization.
- **R19.** Deleting a contact deletes every activity linked to it, including ones also linked to a deal, and clears it as main contact on its deals.
- **R20.** Deleting a deal deletes every activity linked to it, including ones also linked to a contact, and its stage-change entries.

### Tables (Organizations, Contacts, Deals)

- **R21.** Each table has a search box that matches any shown text column as you type (numbers, money and dates aren't searched), columns sorted by clicking their headings (click again to reverse), an "Add" button, and Edit and Delete on each row. Clicking a row opens the record's page. Stage sorts in pipeline order, and status as lead, qualified, customer.
- **R22.** Organizations table: name, industry, website, number of contacts, number of open deals, value of open deals.
- **R23.** Contacts table: name, organization, job title, email, phone, status. A status filter (All, Lead, Qualified, Customer) sits next to the search box and shows a count for each.
- **R24.** Deals table: name, organization, main contact, stage, value, probability, close date. Late deals show a "Late" tag next to the close date, and the line under the page title says how many deals there are and how many are running late.

### Record pages

- **R25.** Organization page: its details, its number of open deals and their value, its contacts, its deals, and a timeline of every activity on any of its contacts or deals, newest first. Edit and Delete buttons.
- **R26.** Contact page: their details, a link to their organization, their deals as main contact, and their timeline, newest first. "Log activity", Edit and Delete buttons.
- **R27.** Deal page: its details (stage, value, probability, expected revenue, close date, organization, main contact, Late tag if late), and its timeline, newest first, with its stage-change entries. "Log activity", Edit and Delete buttons. An activity logged just after a stage change appears above it.
- **R28.** A timeline entry shows its type, description, date and time, the contact and/or deal it's linked to (as links, leaving out the page it's on), and its follow-up date with a "Done" checkbox, marked overdue if it is. Notes, calls and emails have Edit and Delete; stage-change entries don't.
- **R29.** "Log activity" from a contact or deal opens a form with that contact or deal already filled in. The other link can be added. From a contact, the deal picker lists that contact's deals first. From a deal, the contact picker lists the contacts at the deal's organization first.

### Pipeline

- **R30.** One column per stage, in the order New, Qualified, Proposal, Negotiation, Won, Lost. Each card shows the deal's name, organization, value, probability and close date, and a "Late" tag if late. Clicking a card opens the deal's page; Cmd-click or Ctrl-click on its name opens it in a new tab only.
- **R31.** Dragging a card to another column changes its stage (with R11 to R13). Dragging within a column changes its place. A card can be dropped at any place in a column and stays there, after a refresh too. It lands at the card under the pointer, or at the nearest card in the column when the pointer isn't on one. The card moves on screen at once, and goes back with an error message if saving fails. Several quick moves are saved one at a time, in the order they were made.
- **R32.** The board's header shows the number, total value and expected revenue (value times probability) of the open deals, meaning the deals not Won or Lost. Each column's header shows its number of deals, total value and expected revenue. All figures change as the card moves, before the save has finished.
- **R33.** Each column has an "Add deal" button that opens the new-deal form with that stage set. The one in the board's header starts at New.
- **R34.** Dragging also works with the keyboard.

### Dashboard

- **R35.** The dashboard is the landing page.
- **R36.** Headline figures: open pipeline value, open expected revenue, revenue won this month, deals won this month, the number of overdue follow-ups, and revenue won in the last 12 months.
- **R37.** A line chart of revenue won per month and a bar chart of deals won per month, over the last 12 months including the current one. A deal counts in the month of its close date. Months with nothing show zero.
- **R38.** A pipeline visual: the open stages, each with its number of deals, total value and expected revenue.
- **R39.** A sales funnel: value reaching each stage from New to Won, as in concern 3.
- **R40.** Recent activity: the 10 latest activities of every type, stage changes included, each linking to its contact and/or deal.
- **R41.** Follow-ups: overdue ones first (oldest first), then upcoming ones (soonest first), each with its description, linked contact and/or deal, date, and a "Done" checkbox. Ticking it takes the follow-up off the list.
- **R42.** Every figure matches the data, and changes made elsewhere show the next time the dashboard opens.

### Sample data

- **R43.** About 12 organizations across at least 6 industries; about 40 contacts at every status, a few with no organization; about 35 deals at every stage, including Won and Lost deals with close dates spread over the last 12 months, open deals closing over the next months, and at least 4 late deals; about 120 activities of every type, with stage-change entries matching each deal's stage, at least 5 overdue follow-ups, at least 5 due in the next week, and some done. Names are invented and realistic. All dates are relative to the day the seed runs.

### Look and feel

- **R44.** Follows the brand skill, which takes priority over general design advice: Instrument Sans for headings and body, Instrument Serif only for an accent such as the date on the dashboard, JetBrains Mono for money, numbers in tables and dates. Light mode has a `#F0F4F5` page with white panels, and dark mode a `#04232E` page with black panels (R50 to R53). In both, panels are rounded with no outline, no border on one edge of a panel, no line across the top of the page, little or no gradient.
- **R45.** Designed for laptop and desktop screens from 1280 pixels wide. No phone layout.
- **R46.** Money always shows its currency, as in "$48,500 USD" in headline figures and "$48,500" in table cells under a heading that says "Value (USD)". Cents show only when there are some. Expected revenue is rounded to whole dollars on the deal page and the pipeline.
- **R47.** Labels are short and plain, with no exclamation marks. Empty lists say what's missing and, where it helps, how to add it, such as "No deals yet. Add one here or from the Pipeline."
- **R48.** No errors or warnings in the browser console on any screen.

### When something goes wrong

- **R49.** If the backend can't be reached or fails, the page says the load failed. It never shows that as an empty list or a missing record. Only a record that doesn't exist, or was deleted, is called missing, with a link to the dashboard. An unknown address gets the same kind of page.

### Dark mode

- **R50.** The app has a light mode and a dark mode. A toggle at the bottom of the left bar, on every page, switches between them at once, without a reload and without losing anything typed or filtered. It works with the keyboard.
- **R51.** Light mode is the default, whatever the device's own setting. The app remembers the choice in the browser, so it's still there after a refresh or a restart, and `npm run seed` doesn't change it. A page opens in the remembered mode, with no flash of the other one.
- **R52.** Everything follows the mode: every section and record page, charts and their tooltips, dialogs, form fields, the browser's own dropdowns, date pickers and scrollbars, short messages, and the load-failed and missing-record pages.
- **R53.** Small text in dark mode has at least 4.5:1 contrast with what's behind it, the same figure light mode uses for text on white. White text on Cerulean and Raspberry is the one exception (concern 14).

## Design decisions

Choices that aren't obvious from the requirements. The code cites them as "concern 1" to "concern 15".

1. **Fonts offline.** The brand fonts come from Google Fonts, but the app has to work offline, so they're bundled with the `@fontsource` packages.
2. **Six stages, five brand colors.** The open stages use the brand order (New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean), Won uses Midnight (Sea Mist in dark mode) and Lost uses Raspberry. Late deals also use Raspberry, but as a tag with the word "Late", so they can't be confused with Lost. Every stage mark carries its stage's name, so stage never depends on color alone.
3. **The sales funnel.** It counts each open or Won deal in its current stage and in every stage before it, and leaves Lost deals out. It does not rebuild the history from stage-change entries.
4. **Activity date and time.** Activities store a date and time, so entries from the same day stay in order. The form shows both, starting at now. A cleared time means now, or the activity's own time when editing. An untouched date and time keep their seconds.
5. **Stage-change entries.** They're a fourth activity type, written by the app and linked to the deal only. They can't be created, edited or deleted by hand, they're never counted as follow-ups, and they're deleted with their deal.
6. **A value typed in the same save as a stage change wins.** A typed probability is kept over the new stage's usual one, and a typed close date is kept over today.
7. **Where a deal goes on the board when its stage changes in a form.** Only a drag says where, so it goes to the top of its new column. A new deal also starts at the top of its column.
8. **A deal's main contact can be from another organization.** The contact picker lists the deal's organization's contacts first, but any contact is allowed.
9. **Sample data gets old.** It's written relative to the day it was seeded. Weeks later, upcoming follow-ups become overdue and the charts drift. That's expected; `npm run seed` brings it back.
10. **"Today" and time zones.** Everything runs on one computer, so "today" is the computer's local date, and times are stored in local time without a time zone. This needs revisiting when the app moves to Render and Supabase.
11. **Deleting a contact also deletes some deal history.** An activity linked to both a contact and a deal goes when either goes. The delete dialog says how many activities will go, so it's never a surprise.
12. **No migrations.** The backend creates tables that don't exist, but it doesn't alter ones that do. Changing a table means `npm run seed`, which wipes the data. A migration tool is for the Supabase move.
13. **Midnight in dark mode.** Midnight is both the text color and the color of some surfaces in light mode, and it's hard to see on black. So the two have separate tokens: text (`--ink`) turns Sea Mist in dark mode, while the dashboard's hero, the pipeline's header strip and the logo stay Midnight (`--midnight`). Text on Sea Green, Marigold and Coral also stays Midnight. The Won stage switches to Sea Mist with Midnight text.
14. **White on Cerulean and Raspberry.** The brand sets white text on both, at about 4.0:1 and 3.6:1, which is under 4.5:1. The tags and delete buttons keep it in both modes, so the brand colors stay the same and light mode doesn't change.
15. **Things that float in dark mode.** A shadow doesn't show on black, so a black box over a black panel would have no visible edge. Behind a dialog, the page is covered with see-through Midnight, so the black dialog stands out. Chart tooltips and short messages are Sea Mist with Midnight text. A card being dragged on the pipeline turns Midnight.

## Design

### Overview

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

### Repo layout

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

### Data model (SQLite through SQLAlchemy Core)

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

### API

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

### Frontend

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

Adding and editing happen in a dialog over the current page, so the user doesn't lose their place. After saving, the dialog closes, the lists refresh and a short message confirms it ("Deal saved"). Deleting a record from its own page goes back to its table.

### Visual design

The dashboard and pipeline follow mockup C, "Midnight hero" (`docs/mockups/mockup-c.html` and `mockup-c.png`), and the other pages take the same layout, panels and type. One Midnight panel carries the most important view on each of those two pages, and everything else uses the normal panels. The mockups show light mode; dark mode has the same layout and type, and only the colors change. Mockups A and B are for reference only.

**Layout.** A narrow bar on the left in the panel color, 96 pixels wide, with the logo (a Midnight rounded square with a Sea Green "A") and the five sections as an icon with a short label under it: Dashboard, Pipeline, Deals, Contacts, Orgs. The current section shows as a rounded shape in the page color behind its icon and label. At the bottom of the bar, apart from the sections and in the same style, is the mode toggle. It shows the mode it switches to: a moon and "Dark" in light mode, a sun and "Light" in dark mode. The main area has the page background, a page title, and rounded panels with a soft shadow and no outline.

**Color tokens**

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--page` | `#F0F4F5` | `#04232E` | Page background |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, dialogs |
| `--ink` | `#073B4C` (Midnight) | `#CDD8DB` (Sea Mist) | Text |
| `--ink-muted` | `#4C727E` | `#9DB3BB` | Secondary text |
| `--midnight` | `#073B4C` | same | The dashboard's hero panel, the pipeline's header strip, the logo, text on bright colors |
| `--won` | `#073B4C` (Midnight) | `#CDD8DB` (Sea Mist) | Won stage, with white text in light mode and Midnight text in dark |
| `--tooltip` | `#FFFFFF` | `#CDD8DB` (Sea Mist) | Chart tooltips, with Midnight text in both modes |
| `--toast` | `#073B4C` (Midnight) | `#CDD8DB` (Sea Mist) | Short messages, with white text in light mode and Midnight text in dark |
| `--card-lifted` | `#FFFFFF` | `#073B4C` (Midnight) | A pipeline card while it's dragged |
| `--bar-label` | none | `#04232E` at 80% | Backing behind the amount on a pipeline bar, so it stays readable over a bright bar |
| `--placeholder` | `#757575` | `#9DB3BB` | Hint text in search boxes and form fields |
| `--sea-mist` | `#CDD8DB` | same | Labels on Midnight |
| `--sea-green` | `#06D6A0` | same | Primary buttons (Midnight text), New stage, customer status, charts |
| `--marigold` | `#FFC145` | same | Qualified stage, lead status |
| `--coral` | `#F78C6B` | same | Proposal stage |
| `--cerulean` | `#118AB2` | same | Negotiation stage, qualified status, charts, focus outline |
| `--raspberry` | `#EF476F` | same | Lost stage, Late and Overdue tags, delete buttons (white text) |

Each bright color has an `-ink` shade for small text such as links, and a `-tint` for the pipeline columns. Small text is never in the bright color itself. The `-ink` shades are darker than the bright color in light mode, with at least 4.5:1 contrast on white, and lighter in dark mode, with at least 4.5:1 on black, the page color and the tints. The tints are the bright color mixed into the page color, so they're pale in light mode and deep in dark mode.

| Token | Light | Dark |
| --- | --- | --- |
| `--sea-green-ink` | `#04735A` | `#7DEBC9` |
| `--marigold-ink` | `#8A5A00` | `#FFD88A` |
| `--coral-ink` | `#A8492B` | `#FBB49D` |
| `--cerulean-ink` | `#0E7499` | `#6CC7E6` |
| `--raspberry-ink` | `#C42350` | `#FF8FA8` |

Stage and status show as filled rounded tags: Midnight text on Sea Green, Marigold and Coral, white on Cerulean and Raspberry. Won is white on Midnight in light mode and Midnight on Sea Mist in dark mode.

**Type.** Instrument Sans for everything except JetBrains Mono for money, percentages, counts and dates, so digits line up, and Instrument Serif for the date on the dashboard.

**Dashboard.** At the top, a wide Midnight hero panel. On its left, the date in Instrument Serif ("Monday, 14 December"), "How sales are going" under it, and the six headline figures in two columns, with overdue follow-ups in a light Raspberry when there are any. On its right, the revenue-won chart: a Sea Green line with a light fill under it and faint grid lines, with a dot and the amount on the current month only.

Below it, three panels in a row: deals won per month (Cerulean bars, the current month in Sea Green, the count above each bar); open pipeline by stage (one bar per open stage in its color, a faded part for the value and a solid part for the expected revenue, with the value's amount at the right end); and the sales funnel, drawn as a funnel in the stage colors with each stage's name and value beside it. Charts have tooltips with exact figures in USD.

At the bottom, Follow-ups and Recent activity side by side. Each follow-up has a date block on its left (day number and month, or "Overdue" on Raspberry), its description and links, and a checkbox on the right; the list scrolls when it's taller than Recent activity. Recent activity is a timeline with a colored dot for each type: call Marigold, email Cerulean, note Coral, stage change Sea Green.

**Pipeline.** At the top, a Midnight strip with the page title, the open deals, open value and expected revenue, and a Sea Green Add deal button on the right. Below it, six columns side by side, scrolling sideways if the screen is narrow, each tinted in its stage color. Cards are rounded, in the panel color. A dragged card tilts slightly and lifts with a stronger shadow, and in dark mode it turns Midnight. Each column's "Add deal" button sits under its last card.

**Tables.** A panel with the search box and Add button above, a muted header row, tall rows with alternating shading instead of lines, an arrow on the sorted column, and Edit and Delete as icon buttons with labels for screen readers.

**Record pages.** A header panel with the name, tags, key facts and buttons; then two columns, with details and linked records on the left and the timeline on the right. Each timeline entry has an icon in its type's color.

## Testing

`AGENTS.md` says when to run the tests and the other checks.

- **Backend (pytest, `backend/tests/`):** each test runs on a fresh temporary database, with "today" fixed. Covers the database rules, validation, every route, stage changes, board moves, deletes, late and overdue, each dashboard figure, the sample data and the first start.
- **Frontend (Vitest):** money and date formatting, stages, the board's moves and totals, the forms' rules, table search and sort, the delete messages, the mode toggle and its default, and each page run against a stand-in for the API.
- **End to end (Playwright Test with the installed Google Chrome, `e2e/`):** starts both servers on a freshly seeded test database and uses each section the way a salesperson would, including dragging, deleting, a restart, failed loads, a dropped network, and switching to dark mode and finding it still on after a reload. Every test fails on any console error or warning, any failed request it didn't expect, and any request to another host (R2, R48).

Passing tests is necessary, but it isn't enough: someone also uses a change in a real browser, with the console open, before it's called done.

## Not in the product

- Sign-in, user accounts or several users, and a record of who did what
- Use from any computer other than the one it runs on
- A phone layout
- Following the device's own dark mode setting
- AI features
- Email, calendar or phone integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags or custom fields, and changing the pipeline stages
- Importing or exporting data
