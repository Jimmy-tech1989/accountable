# Intent: sign-in, search and a user menu

## Problem

Accountable runs on one computer for one person. A team can't share it, nobody signs in, and there's no quick way to find a record.

## Proposed outcome

A small team shares one Accountable on the web. Everyone signs in and works on the same organizations, contacts and deals, and each record shows who added it. A search box in the top bar finds any organization, contact or deal. A menu under your initials holds the theme, light, dark or system, and signing out.

## Constraints

- The data lives in Postgres on Supabase, still through SQLAlchemy Core. The tests keep their own SQLite databases.
- Sign-in uses Supabase Auth with an email and password. The browser holds only the publishable key. The backend checks the token on every request and takes the user from it, never from the request.
- There's no sign-up page. People are added in Supabase's dashboard.
- The settings live in .env as DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
- Each organization, contact, deal and activity records who added it and who last changed it.
- A person's name is made from their email: ed.donner@example.com shows as "Ed Donner", with the initials ED. An email with one part, such as ed@example.com, shows as "Ed", with the initial E. Nobody types a name.
- "Today" is each person's own local date, from the time zone their browser sends. It decides what's late, overdue and won this month, and the close date set when a deal is won or lost. Times are stored in UTC and shown in local time. Teammates in different time zones can briefly see different figures. This replaces concern 10 in the spec.
- The end-to-end tests and ui-check sign in without anyone's real password and never touch Supabase. CI needs no secrets.
- Search ignores case and works the same on SQLite and Postgres.
- The theme moves from the dark mode button into the menu. System follows the device's setting.
- Accountable now needs an internet connection, for Supabase. The tests still run without one.
- The app deploys to Render's free plan as one web service: FastAPI serves the built frontend and the API, migrations run when it starts, and it answers at its onrender.com address. A render.yaml describes it, with the Supabase settings entered in Render, not written in the file.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- `npm run seed` says which database it will wipe. When that's Supabase, it goes ahead only after a typed confirmation. A local SQLite file is reseeded without asking, as now.
- No new dependencies unless the plan makes the case for one.

Decided while writing the spec (2026-12-19):

- A signed-in person can change their password from the user menu.
- Saving over a teammate's newer change is refused, and the person chooses which version to keep.
- Record pages also show who last changed a record.
- Light stays the default theme until someone chooses another.
- Postgres is checked by hand against Supabase before each deploy, not by automatic tests.

## Not in this change

- Roles and permissions: everyone can do everything.
- Moving the data in the local SQLite file to Supabase. Supabase starts with the sample data.
- Signing in with Google, magic links or a reset for a forgotten password.

## Success criteria

1. npm run check passes and never touches Supabase, with or without the settings in .env.
2. Signed out, every page shows the sign-in screen and every API route refuses. Signed in, everything works as before.
3. Every record and activity shows who added it.
4. Search finds an organization, a contact and a deal by part of a name, in any case.
5. The menu's theme choice is remembered, and System follows the device's setting.
6. The built app runs on this computer the way Render runs it, signed in against Supabase.
7. Late, overdue and "today" follow the browser's time zone, whatever the server's clock is set to.
8. `npm run seed` leaves Supabase untouched unless the confirmation is typed.
