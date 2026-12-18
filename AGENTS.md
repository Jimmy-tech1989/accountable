# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today
- `docs/TECH_STACK.md`: the stack
- `docs/standards.md`: the coding standards. Follow them whenever you write or change code
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` (what we want and why) and `plan.md` (how we build it)

Only read the folder of the change you're working on, the one named after the current branch. The other folders are history.

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before you say a piece of work is done. It runs every suite in order, even if an earlier one fails: pytest (backend), Vitest (frontend), then Playwright (end-to-end, starts the app itself on its own ports and database). It exits non-zero if any test fails. Fix failures until it passes.
