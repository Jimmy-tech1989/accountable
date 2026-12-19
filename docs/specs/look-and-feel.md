# Spec: Look and feel

Part of the spec. `docs/spec.md` has the summary and the index. This covers every page. The visual design of the dashboard, the pipeline, and the tables and record pages is in `dashboard.md`, `pipeline.md` and `records.md`.

## Look and feel

- **R44.** Follows the brand skill, which takes priority over general design advice: Instrument Sans for headings and body, Instrument Serif only for an accent such as the date on the dashboard, JetBrains Mono for money, numbers in tables and dates. Light mode has a `#F0F4F5` page with white panels, and dark mode a `#04232E` page with black panels (R50 to R53). In both, panels are rounded with no outline, no border on one edge of a panel, no line across the top of the page, little or no gradient.
- **R45.** Designed for laptop and desktop screens from 1280 pixels wide. No phone layout.
- **R46.** Money always shows its currency, as in "$48,500 USD" in headline figures and "$48,500" in table cells under a heading that says "Value (USD)". Cents show only when there are some. Expected revenue is rounded to whole dollars on the deal page and the pipeline.
- **R47.** Labels are short and plain, with no exclamation marks. Empty lists say what's missing and, where it helps, how to add it, such as "No deals yet. Add one here or from the Pipeline."
- **R48.** No errors or warnings in the browser console on any screen.

## When something goes wrong

- **R49.** If the backend or the database can't be reached or fails, the page says the load failed. It never shows that as an empty list or a missing record. Only a record that doesn't exist, or was deleted, is called missing, with a link to the dashboard. An unknown address gets the same kind of page.

## Light and dark mode

- **R50.** The app has a light mode and a dark mode. The user menu (R59) has three choices: Light, Dark and System, which follows the device's setting and changes with it while the app is open. A choice takes effect at once, without a reload and without losing anything typed or filtered. It works with the keyboard.
- **R51.** Light is the choice until the user makes another, whatever the device's own setting. The choice is remembered in the browser, so it's still there after a refresh, a restart or signing out, and `npm run seed` doesn't change it. It belongs to the browser, not the person, so it doesn't follow them to another computer. A page opens in the right mode, with no flash of the other one.
- **R52.** Everything follows the mode: every section and record page, charts and their tooltips, dialogs, form fields, the browser's own dropdowns, date pickers and scrollbars, short messages, the user menu, the search results, the sign-in screen, and the load-failed and missing-record pages.
- **R53.** Small text in dark mode has at least 4.5:1 contrast with what's behind it, the same figure light mode uses for text on white. White text on Cerulean and Raspberry is the one exception (concern 14).

## Design decisions

- **Concern 1. Fonts offline.** The brand fonts come from Google Fonts, but they're bundled with the `@fontsource` packages. The app loads nothing from other sites (R2), and the tests run with no internet connection.
- **Concern 2. Six stages, five brand colors.** The open stages use the brand order (New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean), Won uses Midnight (Sea Mist in dark mode) and Lost uses Raspberry. Late deals also use Raspberry, but as a tag with the word "Late", so they can't be confused with Lost. Every stage mark carries its stage's name, so stage never depends on color alone.
- **Concern 13. Midnight in dark mode.** Midnight is both the text color and the color of some surfaces in light mode, and it's hard to see on black. So the two have separate tokens: text (`--ink`) turns Sea Mist in dark mode, while the dashboard's hero, the pipeline's header strip and the logo stay Midnight (`--midnight`). Text on Sea Green, Marigold and Coral also stays Midnight. The Won stage switches to Sea Mist with Midnight text.
- **Concern 14. White on Cerulean and Raspberry.** The brand sets white text on both, at about 4.0:1 and 3.6:1, which is under 4.5:1. The tags and delete buttons keep it in both modes, so the brand colors stay the same and light mode doesn't change.
- **Concern 15. Things that float in dark mode.** A shadow doesn't show on black, so a black box over a black panel would have no visible edge. Behind a dialog, the page is covered with see-through Midnight, so the black dialog stands out. Chart tooltips and short messages are Sea Mist with Midnight text. A card being dragged on the pipeline turns Midnight. The user menu and the search results are Midnight too.

## Visual design

The dashboard and pipeline follow mockup C, "Midnight hero" (`docs/mockups/mockup-c.html` and `mockup-c.png`), and the other pages take the same layout, panels and type. One Midnight panel carries the most important view on each of those two pages, and everything else uses the normal panels. The mockups show light mode, and don't show the top bar; dark mode has the same layout and type, and only the colors change. Mockups A and B are for reference only.

**Layout.** A narrow bar on the left in the panel color, 96 pixels wide, with the logo (a Midnight rounded square with a Sea Green "A") and the five sections as an icon with a short label under it: Dashboard, Pipeline, Deals, Contacts, Orgs. The current section shows as a rounded shape in the page color behind its icon and label. Across the top of the main area is the top bar, on the page background with no line or panel of its own: the search box on the left (`search.md`) and the user menu's button on the right (`accounts.md`). Below it the main area has the page background, a page title, and rounded panels with a soft shadow and no outline.

**Color tokens**

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--page` | `#F0F4F5` | `#04232E` | Page background |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, dialogs |
| `--ink` | `#073B4C` (Midnight) | `#CDD8DB` (Sea Mist) | Text |
| `--ink-muted` | `#4C727E` | `#9DB3BB` | Secondary text |
| `--midnight` | `#073B4C` | same | The dashboard's hero panel, the pipeline's header strip, the logo, text on bright colors |
| `--won` | `#073B4C` (Midnight) | `#CDD8DB` (Sea Mist) | Won stage, with white text in light mode and Midnight text in dark |
| `--tooltip` | `#FFFFFF` | `#CDD8DB` (Sea Mist) | Chart tooltips, with Midnight text in both modes |
| `--toast` | `#073B4C` (Midnight) | `#CDD8DB` (Sea Mist) | Short messages, with white text in light mode and Midnight text in dark |
| `--popover` | `#FFFFFF` | `#073B4C` (Midnight) | The user menu and the search results, with `--ink` text |
| `--card-lifted` | `#FFFFFF` | `#073B4C` (Midnight) | A pipeline card while it's dragged |
| `--bar-label` | none | `#04232E` at 80% | Backing behind the amount on a pipeline bar, so it stays readable over a bright bar |
| `--placeholder` | `#757575` | `#9DB3BB` | Hint text in search boxes and form fields |
| `--sea-mist` | `#CDD8DB` | same | Labels on Midnight |
| `--sea-green` | `#06D6A0` | same | Primary buttons and the user's initials (Midnight text), New stage, customer status, charts |
| `--marigold` | `#FFC145` | same | Qualified stage, lead status |
| `--coral` | `#F78C6B` | same | Proposal stage |
| `--cerulean` | `#118AB2` | same | Negotiation stage, qualified status, charts, focus outline |
| `--raspberry` | `#EF476F` | same | Lost stage, Late and Overdue tags, delete buttons (white text) |

Each bright color has an `-ink` shade for small text such as links, and a `-tint` for the pipeline columns. Small text is never in the bright color itself. The `-ink` shades are darker than the bright color in light mode, with at least 4.5:1 contrast on white, and lighter in dark mode, with at least 4.5:1 on black, the page color and the tints. The tints are the bright color mixed into the page color, so they're pale in light mode and deep in dark mode.

| Token | Light | Dark |
| --- | --- | --- |
| `--sea-green-ink` | `#04735A` | `#7DEBC9` |
| `--marigold-ink` | `#8A5A00` | `#FFD88A` |
| `--coral-ink` | `#A8492B` | `#FBB49D` |
| `--cerulean-ink` | `#0E7499` | `#6CC7E6` |
| `--raspberry-ink` | `#C42350` | `#FF8FA8` |

Stage and status show as filled rounded tags: Midnight text on Sea Green, Marigold and Coral, white on Cerulean and Raspberry. Won is white on Midnight in light mode and Midnight on Sea Mist in dark mode.

**Type.** Instrument Sans for everything except JetBrains Mono for money, percentages, counts and dates, so digits line up, and Instrument Serif for the date on the dashboard.
