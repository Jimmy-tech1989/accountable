# Plan: dark mode

Builds R50 to R53 and concerns 13 to 15 of `docs/spec.md`, for `docs/changes/dark-mode/intent.md`. It's frontend only, with no new dependencies. No code has been written yet.

**Approach:** `<html>` gets `data-mode="dark"`, and one block in `styles.css` gives the color tokens their dark values. Components keep using tokens and don't know which mode is on. Only the toggle does.

## Files that change

New:

- `frontend/src/lib/mode.ts`: reads the current mode from `<html>`, switches it, and saves the choice in local storage
- `frontend/src/components/ModeToggle.tsx`: the button, with a moon and "Dark" or a sun and "Light" (`lucide-react` has both icons)
- `frontend/src/lib/mode.test.ts`, `frontend/src/components/ModeToggle.test.tsx`, `e2e/dark-mode.spec.ts`: see Proof
- `docs/changes/dark-mode/`: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`

Tokens and startup:

- `frontend/src/styles.css`: new tokens `--midnight`, `--won`, `--on-won`, `--tooltip`, `--toast` and `--on-toast`; the dark block, which also covers faint lines, shadows, the dialog overlay and `color-scheme`; primary button text becomes `--midnight`
- `frontend/index.html`: a short inline script that sets the saved mode before the first paint, and a link to `styles.css`
- `frontend/src/main.tsx`: no longer imports `styles.css`; messages use the toast tokens

Moving from `--ink` to the right token:

- Midnight surfaces: `DashboardPage.module.css` (hero), `PipelinePage.module.css` (strip), `Layout.module.css` (logo), `RevenueChart.tsx` (outlines of the dot and label)
- Midnight on bright colors: `lib/stages.ts` (tags), `Timeline.module.css` (activity icons and the Done tick)
- Won: `lib/stages.ts`, with `stages.test.ts` updated to expect `--won`
- Tooltips: `ChartTooltip.module.css`

Layout and docs:

- `Layout.tsx` and `Layout.module.css`: the toggle at the bottom of the left bar
- `docs/STATUS.md`: what was done. `docs/spec.md` changes only if the build shows it's wrong

## Order of work

**Phase 1: Record light mode as it is.** Using the test database and a fixed clock, screenshot every section, a record page, a form, a delete dialog, a tooltip and a message. Keep these outside the repo.

**Phase 2: Split the tokens, light mode only.** Add the new tokens with today's values and move each use of `--ink` listed above. Screenshots must match phase 1 exactly.

**Phase 3: Switching and remembering.** Add `mode.ts`, the inline script, the stylesheet link and the toggle, with their unit tests. Compare light mode again, ignoring only the toggle.

**Phase 4: Dark values.** Add the dark block with the spec's colors. Go through every page in Chrome with the console open, including charts, dialogs, form errors, date pickers, dragging a card, messages, and the load-failed and missing-record pages.

**Phase 5: Proof.** Write the end-to-end tests, save the four screenshots, run `npm run check` and update `docs/STATUS.md`.

After that come the review and its fixes, then `docs/IMPROVE.md` before the merge.

## Risks

- **Light mode changes by accident.** `--ink` is used for both text and surfaces today. Splitting it in its own phase, with a screenshot comparison, shows any slip before dark colors are added.
- **A white flash on loading.** In `npm run dev`, Vite adds imported styles only once the JavaScript runs, so setting the mode early isn't enough. Linking `styles.css` from `index.html` makes the browser wait for it.
- **The storage key is written twice**, in the inline script and in `mode.ts`, because the script runs before any module loads. The reload test fails if they differ.
- **Local storage can be blocked.** Reading and saving must not crash the app. It opens in light mode, and the toggle still works until a reload.
- **Low contrast in spots the token table misses**, such as amounts on top of the half-transparent pipeline bars. The contrast test can't see overlapping layers, so these are checked by eye and by measuring.
- **Black on black.** Dialogs and dragged cards may lack a clear edge. Concern 15 covers dialogs; a dragged card over another card needs a look in phase 4, and I'd ask before changing the design.
- **Short windows.** A sixth item in the left bar could be cut off, so the bar scrolls if it doesn't fit.

## Proof

Unit tests (Vitest):

- `mode.test.ts`: light when nothing is saved or the saved value is unknown; switching sets `<html>` and saves the choice; blocked storage doesn't crash
- `ModeToggle.test.tsx`: shows the mode it switches to, has a clear name for screen readers, and changes on click and with the keyboard
- `stages.test.ts`: Won uses its own color and text tokens, and the other stages keep their colors

End-to-end tests (Playwright, `e2e/dark-mode.spec.ts`):

- Opens in light mode even when the device prefers dark; the toggle turns on dark mode, and it's still on after a reload; switching back is remembered too (success criterion 2)
- The toggle is on every section, the record pages and the missing-record page, and switching keeps the text in a table's search box
- With the app's JavaScript held back, a reload in dark mode already has the dark page color
- A dialog, a chart tooltip and a message all have their dark colors
- In dark mode, small text on every section and record page has at least 4.5:1 contrast, leaving out white on Cerulean and Raspberry (concern 14)
- Like every end-to-end test, these fail on any console error or warning

By hand:

- Light mode matches the phase 1 screenshots, apart from the toggle
- The four screenshots are saved and checked by eye (success criterion 3)
- `npm run check` passes, with the existing tests unchanged except for Won in `stages.test.ts` (success criterion 1)
