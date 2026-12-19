# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong. Check that what the screen says (captions, messages, empty states) is true in every state: light and dark mode, a failed load or save, missing data.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` that it touches and its `plan.md` say, with nothing missing and nothing extra.
- **Described in the spec:** flag any code that does something the spec doesn't describe, in `docs/spec.md` or the area files. Flag any area file, or the summary or index in `docs/spec.md`, that the change makes out of date and doesn't update. Compare the files the change adds with the repo layout in `docs/specs/architecture.md`, and check that each spec update its `plan.md` lists was made.
- **Follows standards.md:** the change keeps to the coding standards in `docs/standards.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
