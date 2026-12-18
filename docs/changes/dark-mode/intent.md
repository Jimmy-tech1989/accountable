# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- **Panels.** In dark mode the page is `#04232E`, and panels, cards and dialogs are pure black (`#000000`), as the brand skill says.
- **Midnight.** The dashboard's hero panel and the pipeline's header strip stay Midnight in dark mode. The Won stage's tags, bars and marks switch to Sea Mist with Midnight text, so they stand out.
- **Toggle.** It sits at the bottom of the left bar: a sun or moon icon with a short label, in the same style as the section links.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
