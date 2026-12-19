# Spec: Dashboard

Part of the spec. `docs/spec.md` has the summary and the index.

## Requirements

- **R35.** The dashboard is the landing page.
- **R36.** Headline figures: open pipeline value, open expected revenue, revenue won this month, deals won this month, the number of overdue follow-ups, and revenue won in the last 12 months.
- **R37.** A line chart of revenue won per month and a bar chart of deals won per month, over the last 12 months including the current one. A deal counts in the month of its close date. Months with nothing show zero.
- **R38.** A pipeline visual: the open stages, each with its number of deals, total value and expected revenue.
- **R39.** A sales funnel: value reaching each stage from New to Won, as in concern 3.
- **R40.** Recent activity: the 10 latest activities of every type, stage changes included, each with who added it and linking to its contact and/or deal.
- **R41.** Follow-ups: overdue ones first (oldest first), then upcoming ones (soonest first), each with its description, linked contact and/or deal, date, who added it, and a "Done" checkbox. Ticking it takes the follow-up off the list.
- **R42.** Every figure matches the data, and changes made elsewhere, by teammates too, show the next time the dashboard opens. The figures cover the whole team's work, and "this month" and the date at the top follow the user's own today (R65).

## Design decisions

- **Concern 3. The sales funnel.** It counts each open or Won deal in its current stage and in every stage before it, and leaves Lost deals out. It does not rebuild the history from stage-change entries.

## Visual design

**Dashboard.** Under the top bar, a wide Midnight hero panel. On its left, the date in Instrument Serif ("Monday, 14 December"), "How sales are going" under it, and the six headline figures in two columns, with overdue follow-ups in a light Raspberry when there are any. On its right, the revenue-won chart: a Sea Green line with a light fill under it and faint grid lines, with a dot and the amount on the current month only.

Below it, three panels in a row: deals won per month (Cerulean bars, the current month in Sea Green, the count above each bar); open pipeline by stage (one bar per open stage in its color, a faded part for the value and a solid part for the expected revenue, with the value's amount at the right end); and the sales funnel, drawn as a funnel in the stage colors with each stage's name and value beside it. Charts have tooltips with exact figures in USD.

At the bottom, Follow-ups and Recent activity side by side. Each follow-up has a date block on its left (day number and month, or "Overdue" on Raspberry), its description, links and who added it, and a checkbox on the right; the list scrolls when it's taller than Recent activity. Recent activity is a timeline with a colored dot for each type: call Marigold, email Cerulean, note Coral, stage change Sea Green.
