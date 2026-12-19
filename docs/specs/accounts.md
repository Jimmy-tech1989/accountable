# Spec: Sign-in and people

Part of the spec. `docs/spec.md` has the summary and the index. How people are added in Supabase is in `running.md`, and the theme choices are in `look-and-feel.md`.

## Signing in

- **R54.** Signed out, every address shows the sign-in screen: email, password and a "Sign in" button. After signing in, the page at that address opens. A wrong email or password gives one message for both, "Email or password is wrong", so it doesn't reveal who has an account. If Supabase can't be reached, the screen says so and keeps the email typed. There is no sign-up, forgotten password or other way to sign in.
- **R55.** Every route under `/api` refuses a request without a valid token, with a 401. The backend checks the token on every request and takes the user from it. Nothing else in a request can say who the user is. The only things served without signing in are the frontend's own files and a health check that says nothing but that the app is up. FastAPI's documentation pages are off.
- **R56.** A person stays signed in on that browser, after a refresh or a restart too, until they sign out. Signing out ends the session on that browser, in all its tabs, and clears the loaded records. If a session ends by itself, the sign-in screen appears, and signing in again returns to the same address.

- **R66.** A signed-in person can change their password, from "Change password" in the user menu. A dialog asks for the current password, the new one and the new one again. The new one needs at least 8 characters. A wrong current password, a short new one or two that don't match is pointed out on its field. After saving, a short message confirms it ("Password changed") and the person stays signed in. The password goes straight to Supabase, never through the backend.

## Who added what

- **R57.** Every organization, contact, deal and activity records who added it and who last changed it, taken from the signed-in user. Record pages show "Added by" with the name and date, and "Last changed by" with the name and date once the record has been changed. Timeline entries, and activities and follow-ups on the dashboard, show the name of the person who added them.
- **R58.** A person's name is made from their email, and nobody types one. It's the part before the @, leaving out anything from a "+" on, split at dots and underscores, with a capital at the start of each part: ed.donner@example.com is "Ed Donner". The initials are the first letters of the first and last parts: "ED". With one part, such as ed@example.com, it's "Ed" and "E".

What counts as a change: saving the edit form, ticking or clearing "Done", and dragging a deal. Only the dragged deal counts, not the others whose places shift. Deleting a record doesn't count as changing the records linked to it. A stage-change entry is added by the person who moved the deal.

## User menu

- **R59.** A round button with the user's initials sits at the right of the top bar on every page. Its menu shows their name and email, the theme (Light, Dark or System, with the current one marked; R50 and R51), "Change password" (R66) and "Sign out". It works with the keyboard, and closes with Escape or a click elsewhere.

## Design decisions

- **Concern 17. The publishable key is public.** Anyone who opens the site can read it, so it must not be enough to get in. Two things see to that. Sign-ups are turned off in Supabase, because otherwise anyone could make an account with the key, with or without a sign-up page. And row level security is on for every table, with no policies, so Supabase's own data API gives nothing away, signed in or not. The migrations turn it on. The backend connects as the tables' owner, so it isn't affected.
- **Concern 18. Removing a person takes up to an hour.** The backend checks tokens against Supabase's public signing keys, without asking Supabase about each request, which keeps the app quick. A token lasts an hour, so someone removed in Supabase can carry on until theirs runs out. Their name stays on what they added.
- **Concern 23. Forgotten passwords.** Whoever adds a person chooses their first password, and the person should change it once they've signed in. There's no reset for a forgotten one, because that needs emails and a page for the link. Whoever manages Supabase removes the person and adds them again. They then count as a new person, and what they added before keeps their name, because the name comes from the email.

## Visual design

**Sign-in screen.** One panel in the middle of the page background, with the logo, "Accountable", the two fields and a Sea Green "Sign in" button. No left bar or top bar. It opens in the theme remembered on that browser.

**User menu.** The button is a Sea Green circle with Midnight initials, in both modes. The menu is a rounded box that opens under it, lined up with its right edge, in the `--popover` color.
