# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Check that the review's findings are in `docs/STATUS.md`, each marked fixed, accepted by the person or open. List any open ones to the person. An open Important one means the change isn't ready to merge.
2. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught.
3. Compare that with the earlier review findings in `docs/STATUS.md`. Look for the same kind of mistake, even when the details differ.
4. For a mistake that has happened twice, if a tool can catch it, add it to the checks. Otherwise add the correction to `AGENTS.md` (for building) or `docs/review.md` (for reviewing), or suggest a change to `docs/standards.md` for the person to make. Keep it to a sentence or two, and name the cases behind it when you report. Leave out mistakes that happened once.
5. Remove anything out of date in `AGENTS.md`, `docs/` and the checks. Check that the files they name exist, with the same capitals: Linux and CI care, a Mac doesn't. Leave the folders of past changes alone.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.
