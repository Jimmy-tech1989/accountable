# Plan: sign-in, search and a user menu

Builds R54 to R67, the changed parts of R1 to R6, R43 and R50 to R52, and concerns 10, 12 and 16 to 23, for `docs/changes/multi-user/intent.md`. `docs/spec.md` and `docs/specs/` already describe the result. No code has been written yet.

**New dependencies**

| Package | Why |
| --- | --- |
| `psycopg[binary]` | SQLAlchemy needs a driver to reach Postgres |
| `alembic` | Migrations on SQLite and Postgres, from SQLAlchemy's own authors |
| `pyjwt[crypto]` | Checks a token's signature against Supabase's public keys. Not something to write by hand |
| `tzdata` | The backend has to know every time zone a browser can send, whatever the server has installed |
| `@supabase/auth-js` | The sign-in part of Supabase's JavaScript library. The full `supabase-js` adds data, storage and realtime code we don't use |
| `@radix-ui/react-dropdown-menu` | The user menu, from the same family as our dialogs |
| `cmdk` | The search list: arrow keys, groups and screen-reader roles |

## Files that change

Nine parts. Each file belongs to one part, and only that part's agent edits it. When another part needs a change there, such as the top bar showing the search box, the owner makes it. Tests belong to the part they test. "New" marks new files.

**A. Packages and running**

- `package.json`, `frontend/package.json`, `package-lock.json`, `pyproject.toml`, `uv.lock`: every dependency above, added in one go, and the scripts `build`, `start` and `dev:stand-in`
- `scripts/with-env.mjs` (new): loads `.env` if it's there, then runs a command. Only `dev`, `seed`, `build` and `start` use it, so the tests never see `.env`
- `frontend/vite.config.ts`, `frontend/src/vite-env.d.ts` (new): pass the browser `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` by exact name; unit tests run in a time zone that isn't UTC
- `render.yaml` (new)

**B. Database and sign-in, backend**

- `backend/app/settings.py` (new): reads the settings and names any that are missing
- `backend/app/db.py`: engine for SQLite or Postgres, one writer at a time on both, a UTC time column type, `now()` in UTC, `today()` from the request's time zone
- `backend/app/people.py` (new): the `people` table, the token check, the signed-in person, names and initials, `GET /api/me`
- `backend/app/crm/tables.py`: `created_by`, `updated_by`, `version`, UTC times, 64-bit money
- `backend/app/migrations/` (new): `env.py` and `versions/0001_first_tables.py`
- `backend/app/main.py`: sign-in and time zone required on all of `/api`, `/health`, the built frontend, migrations at startup, docs pages off
- `backend/app/seed.py`: three invented teammates, the confirmation
- `backend/tests/`: `conftest.py`, `test_db.py`, `test_startup.py`, `test_seed.py`, `test_health.py`, and new `test_settings.py`, `test_people.py`, `test_sign_in.py`, `test_time_zones.py`, `test_migrations.py`, `test_frontend_files.py`

**C. Records, backend**

- `backend/app/crm/`: `schemas.py`, `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py`
- `backend/tests/`: `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_move.py`, `test_activities.py`, `test_dashboard.py`, `test_deletes.py`, `test_validation.py`, and new `test_added_by.py`, `test_conflicts.py`

**D. Frontend shell and sign-in**

- `frontend/src/auth.ts` (new): the only file that talks to Supabase
- `frontend/src/features/sign-in/` (new): `SignInPage.tsx`, its CSS and test
- `frontend/src/api.ts`, `types.ts`, `main.tsx`, `App.tsx`: token and time zone on every request, 401 and 409 handling, the new fields, the sign-in screen in place of the pages
- `frontend/src/components/Layout.tsx`, `Layout.module.css`, and new `TopBar.tsx`, `TopBar.module.css`
- `frontend/src/lib/format.ts`: UTC to local time and back
- `frontend/src/styles.css`: the `--popover` token
- `frontend/src/test/`, `App.test.tsx`, `api.test.ts`, `lib/format.test.ts`, and new `auth.test.ts`

**E. Records, frontend**

- `frontend/src/components/`: `FormDialog.tsx`, `FormDialog.module.css`, `RecordLayout.tsx`, `RecordLayout.module.css`, and new `SaveConflict.tsx`, its CSS and test
- `frontend/src/features/organizations/`, `contacts/`, `deals/`, `activities/`: forms, queries, pages, the timeline and their tests
- `frontend/src/features/dashboard/`: `FollowUps.tsx`, `RecentActivity.tsx`, their CSS, `dashboard.test.tsx`
- `frontend/src/features/pipeline/`: only if its tests need the new fields

**F. Search**

- `backend/app/search.py`, `backend/tests/test_search.py` (new)
- `frontend/src/components/SearchBox.tsx`, its CSS and test (new)

**G. User menu and theme**

- `frontend/src/components/`: new `UserMenu.tsx`, `ChangePasswordDialog.tsx`, their CSS and tests; `ModeToggle.tsx` and its test are deleted
- `frontend/src/lib/mode.ts`, `mode.test.ts`, `frontend/index.html`: Light, Dark or System

**H. End-to-end tests**

- `playwright.config.ts`, `e2e/helpers.ts` and the existing specs that call the API or use the toggle
- `e2e/supabase-stand-in.ts` (new): the stand-in for Supabase Auth, with invented users and a signing key made at each start, so no key is in the repo
- New specs: `sign-in`, `two-people`, `time-zones`, `search`, `user-menu`
- `.claude/agents/ui-check.md`: the stand-in's address and user, and the theme in the menu

**I. Docs**

- `docs/STATUS.md`, `docs/TECH_STACK.md`
- `docs/specs/architecture.md` and `running.md`: `settings.py`, `scripts/` and `npm run dev:stand-in`. Other area files only if the build shows they're wrong

## Order of work

Each phase ends with `npm run check` passing, and the next one waits for that.

### Phase 1: sign-in and the database

1. **Packages and agreed shapes (A, D).** Add every dependency. Then fix what the parts rely on, so they can work side by side:
   - Requests carry `Authorization: Bearer <token>` and `X-Time-Zone: Europe/London`
   - Records and activities gain `version`, `created_at`, `created_by_name`, `updated_at` and `updated_by_name`
   - Times come back in UTC, and must be sent with an offset
   - A refused save is a 409 with `message`, `changed_by`, `changed_at` and `current`, the record as it is now
   - `GET /api/me` gives `name`, `initials` and `email`
2. **Database (B).** Settings, engine, tables, the first migration, startup and the seed. Startup takes the writer lock, checks whether the database is new, migrates and seeds, all in one transaction. An SQLite file from before migrations is refused, with a message to run `npm run seed`.
3. **Sign-in, backend (B).** The token check: signature, expiry, issuer and audience, with only asymmetric algorithms accepted. The person is added to `people` on first use. If Supabase's keys can't be fetched the answer is 503, so nobody is signed out by an outage.
4. **Records, backend (C).** Who added and changed each record, `version`, and refused saves. After step 3.
5. **Sign-in, frontend (D).** `auth.ts`, the sign-in screen, signing out when a session ends, local times. Can run beside steps 2 to 4.
6. **Records, frontend (E).** "Added by" and "Last changed by", names in timelines and on the dashboard, and the two choices when a save is refused. After step 5.
7. **Stand-in and end-to-end tests (H).** The stand-in can be built from step 1 on. Then the existing specs run signed in, and the new sign-in, two-people and time-zone specs are added.
8. **First run against Supabase.** Needs your project set up as in `docs/specs/running.md`, and your `.env`. It's here so that a Postgres problem shows up before search and the menu are built on top.

The dark mode button stays where it is until phase 3. Until then signing out has no button, only its function and unit tests.

### Phase 2: search

1. **Backend (F).** Read the names from the three tables and match them in Python: normalize both sides, ignore case with `casefold`, sort without accents. Neither database's rules are involved (concern 21). The lists already read every row, so this costs no more than opening a table.
2. **The box (F).** `SearchBox.tsx`, with a 200 ms pause and old requests cancelled.
3. **Wiring (B, D).** `main.py` mounts the route. `TopBar.tsx` is added to the layout with the search box.
4. **End-to-end test (H).**

### Phase 3: the user menu

1. **Theme (G).** `mode.ts` and the script in `index.html` learn System. The saved key and its `light` and `dark` values stay, so nobody loses their choice.
2. **Menu and password dialog (G).**
3. **Wiring (D).** `TopBar.tsx` shows the menu and `Layout.tsx` drops the dark mode button. G then deletes `ModeToggle.tsx`.
4. **End-to-end tests (H)**, with the dark mode spec moved to the menu, and `ui-check.md`.

### Phase 4: ready to deploy

1. Run `ui-check` against `npm run dev:stand-in`, in light and dark mode, the sign-in screen included.
2. `npm run build` and `npm start` against Supabase, with the checks by hand under Proof.
3. Docs (I).

Then the review and its fixes, `docs/IMPROVE.md`, the merge and the deploy to Render.

## Risks

**Data and security**

- **The first run and `npm run seed` write to your real Supabase project.** The first start adds tables and sample data to an empty database. The seed asks for `wipe`. Agents won't run either against Supabase without your go-ahead.
- **Supabase exposes every table in `public`, Alembic's own `alembic_version` too.** The first migration turns on row level security for all six tables, and a test checks that none is missed.
- **A refreshed page could hide a teammate's change.** Records refresh behind an open form. If the form sent the refreshed `version`, it would overwrite silently, so it keeps the one it opened with.
- **Board moves could look like edits.** `updated_at` changes by itself on any update today, so renumbering neighbors would count. The automatic update goes, and changes are marked explicitly.
- **One browser, two people.** Signing out clears everything loaded, or the next person would briefly see the last one's data.

**Postgres, which no automatic test covers**

- **Writers could mix.** SQLite's write lock has no direct equivalent, so every change first takes a Postgres advisory lock, released when its transaction ends. Startup uses the same lock.
- **Totals change type.** Postgres returns the sum of 64-bit integers as a decimal, so sums are cast back.
- **Connections.** The session pooler allows few at once, and a deploy briefly runs two versions. The app keeps to five, and tests each before use because idle ones get dropped.
- **Speed.** Every request now goes to Supabase's region and back several times. Render and Supabase should be in the same region.

**Things to confirm while building**

- **Render's Python service needs Node.js to build the frontend.** Its [language docs](https://render.com/docs/language-support) confirm uv but I couldn't confirm Node.js. If it's missing, the service becomes a Docker one, which adds a `Dockerfile` to part A.
- **The current password.** Supabase's docs call the field `currentPassword`, and the library's types call it `current_password`. The stand-in copies what the library really sends, and the real thing is checked by hand.
- **The stand-in could differ from Supabase.** It only covers signing in, renewing, signing out, changing a password and the public keys. Step 8 of phase 1 finds differences early.

**Tests**

- **Almost every existing backend and end-to-end test needs a signed-in user and a time zone.** That goes in `conftest.py` and `helpers.ts`, not in each test. The helpers must not add headers to the browser's own requests, or they'd hide the app forgetting them.
- **The one-second limit.** The slowest unit test today takes about 0.3 seconds. Tests make one signing key per run and use fake timers for the search pause.

## Proof

### Unit tests, backend (pytest)

- `test_settings.py`: each missing setting is named; the database address is shown without its password
- `test_sign_in.py`: every `/api` route, listed from the app itself, gives 401 with a missing, expired or forged token, or one with the wrong issuer or audience; 503 when the keys can't be fetched; a user named in the request is ignored; the docs pages are off
- `test_people.py`: names and initials for `ed.donner`, `ed`, underscores and `+` tags; a person is added once, even with several first requests together; a changed email is updated
- `test_time_zones.py`: today either side of midnight in two zones; late, overdue, won this month and the close date follow the browser's zone; a missing or unknown zone is refused; times come back in UTC
- `test_migrations.py`: migrating gives exactly the tables in the code; the Postgres version of the SQL turns on row level security for every table; a failed migration changes nothing; an old SQLite file is refused
- `test_startup.py`: a new database is migrated and seeded, an existing one keeps its data
- `test_seed.py`: SQLite reseeds without asking; another database only after `wipe`, and not after anything else or with no input; the password is never printed; records are spread across the three teammates
- `test_added_by.py`: each kind of record shows who added and last changed it; Done and a drag count; renumbered neighbors and records linked to a deleted one don't
- `test_conflicts.py`: an old `version` is refused for all four kinds, stores nothing, and says who, when and the current record; saving with the current version works; a deleted record gives 404
- `test_search.py`: part of a name in any case, `élan` and `Élan`, `%` and `_` as plain text, spaces trimmed, order, five per group with the full count, empty text
- `test_frontend_files.py`: a page address opens the app, an unknown `/api` address or missing script gives 404

### Unit tests, frontend (Vitest)

- `auth.test.ts`, `api.test.ts`: token and time zone on each request; a 401 leads to the sign-in screen; being offline doesn't sign anyone out
- `SignInPage.test.tsx`: wrong details, Supabase out of reach with the email kept, and success
- `format.test.ts`: UTC to local and back, across midnight and a clock change
- `SaveConflict.test.tsx` and the form tests: both choices, being asked again, a deleted record, and a form whose record refreshed behind it
- The page tests: "Added by", "Last changed by" only after a change, names in timelines and on the dashboard
- `SearchBox.test.tsx`: the pause, groups and "5 of 12 shown", keys, nothing found, and a failure not shown as nothing found
- `UserMenu.test.tsx`, `ChangePasswordDialog.test.tsx`: contents, keyboard, Escape, and each password error on its field
- `mode.test.ts`: light by default, each choice remembered, System following the device, blocked storage

### End-to-end tests (Playwright)

- `sign-in.spec.ts`: every address shows the sign-in screen signed out, then opens the page asked for; still signed in after a reload; a session that ends by itself
- `two-people.spec.ts`: two browsers see each other's records with the right names, and editing the same record gives both choices
- `time-zones.spec.ts`: browsers in Kiritimati and Pago Pago, which are always on different dates, disagree on whether the same deal is late
- `search.spec.ts`: finds an organization, a contact and a deal in any case, and opens each with the keyboard
- `user-menu.spec.ts`: the theme is remembered and System follows the device; changing a password, then signing in with it; signing out in one tab signs out the other
- `offline.spec.ts`, rewritten: with the network down, saving fails with a message and the form keeps what's typed, then works once it's back
- The existing specs, signed in. `helpers.ts` still fails any test that contacts a host other than the app or the stand-in

### By hand

- `npm run check` passes in a fresh copy with no `.env`, and in this one (criterion 1)
- No unit test takes a second or more, from `pytest --durations` and Vitest's report
- The built app, signed in against Supabase, passes the checklist at the end of Testing in `docs/specs/architecture.md`, with records made for the check and deleted after (criteria 2 to 6)
- `npm run seed` against Supabase, answered with something other than `wipe`, changes nothing (criterion 8)
