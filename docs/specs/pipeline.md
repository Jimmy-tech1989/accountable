# Spec: Pipeline

Part of the spec. `docs/spec.md` has the summary and the index. The rules for stages are in `deals.md`.

## Requirements

- **R30.** One column per stage, in the order New, Qualified, Proposal, Negotiation, Won, Lost. Each card shows the deal's name, organization, value, probability and close date, and a "Late" tag if late. Clicking a card opens the deal's page; Cmd-click or Ctrl-click on its name opens it in a new tab only.
- **R31.** Dragging a card to another column changes its stage (with R11 to R13). Dragging within a column changes its place. A card can be dropped at any place in a column and stays there, after a refresh too. It lands at the card under the pointer, or at the nearest card in the column when the pointer isn't on one. The card moves on screen at once, and goes back with an error message if saving fails. Several quick moves are saved one at a time, in the order they were made.
- **R32.** The board's header shows the number, total value and expected revenue (value times probability) of the open deals, meaning the deals not Won or Lost. Each column's header shows its number of deals, total value and expected revenue. All figures change as the card moves, before the save has finished.
- **R33.** Each column has an "Add deal" button that opens the new-deal form with that stage set. The one in the board's header starts at New.
- **R34.** Dragging also works with the keyboard.

## Design decisions

- **Concern 7. Where a deal goes on the board when its stage changes in a form.** Only a drag says where, so it goes to the top of its new column. A new deal also starts at the top of its column.

## Visual design

**Pipeline.** Under the top bar, a Midnight strip with the page title, the open deals, open value and expected revenue, and a Sea Green Add deal button on the right. Below it, six columns side by side, scrolling sideways if the screen is narrow, each tinted in its stage color. Cards are rounded, in the panel color. A dragged card tilts slightly and lifts with a stronger shadow, and in dark mode it turns Midnight. Each column's "Add deal" button sits under its last card.
