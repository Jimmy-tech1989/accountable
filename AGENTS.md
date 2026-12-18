# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today
- `docs/TECH_STACK.md`: the stack
- `docs/standards.md`: the coding standards. Follow them whenever you write or change code
- `docs/STATUS.md`: what's done so far
- `docs/review.md`: how changes are reviewed
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` (what we want and why) and `plan.md` (how we build it)

Only read the folder of the change you're working on, the one named after the current branch. The other folders are history.

Update `docs/STATUS.md` when you finish a piece of work

When the build adds or changes something the user can see, update `docs/spec.md` in the same piece of work. A line in `docs/STATUS.md` isn't enough

Fix a problem your change causes, or ask about it before you call the work done. "Known limits" in `docs/STATUS.md` is only for limits the person has accepted

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`

## Checks

Run `npm run check` before you say a piece of work is done. It runs all of these, even when one fails, and exits non-zero if any fails. Fix failures until it passes.

- Prettier and ESLint (frontend and end-to-end tests), `ruff format` and `ruff check` (backend)
- Cyclomatic complexity of at most 15 per function
- `tsc` (frontend) and `ty` (backend)
- gitleaks, on git's history and on the folder. Only the git-ignored `.env` is allowed
- `npm test`: pytest (backend), Vitest (frontend), then Playwright (end-to-end, starts the app itself on its own ports and database). The backend and frontend unit tests each need at least 80% coverage

`npm run check:quick` leaves out the end-to-end tests, for use while you work. `npm run format` fixes the formatting.

Fix the code, not the rule: don't loosen a setting, turn off a rule or leave a file out without asking first.
