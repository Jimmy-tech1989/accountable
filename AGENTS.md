# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before you say a piece of work is done. It runs every suite in order, even if an earlier one fails: pytest (backend), Vitest (frontend), then Playwright (end-to-end, starts the app itself on its own ports and database). It exits non-zero if any test fails. Fix failures until it passes.
