# Spec: What all records share

Part of the spec. `docs/spec.md` has the summary and the index. Who added a record is in `accounts.md`. Each kind of record has its own file: `organizations.md`, `contacts.md`, `deals.md` and `activities.md`.

## Validation

- **R16.** The backend validates everything, and the forms check the same rules before saving: required fields, a valid email and a valid website address if given, the limits on value and probability in R9, and at least one of contact or deal on an activity. The forms also point out a half-typed date or time, and a year that isn't four digits, so neither is saved as no date. An error says which field and why, in plain words.

## Deleting

- **R17.** Every delete asks first, in a dialog that names the record and says what will happen to linked records, with counts. For example: "Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept, with no organization."

## Tables

- **R21.** Each table has a search box that matches any shown text column as you type (numbers, money and dates aren't searched), columns sorted by clicking their headings (click again to reverse), an "Add" button, and Edit and Delete on each row. Clicking a row opens the record's page. Stage sorts in pipeline order, and status as lead, qualified, customer.

## Adding and editing

Adding and editing happen in a dialog over the current page, so the user doesn't lose their place. After saving, the dialog closes, the lists refresh and a short message confirms it ("Deal saved"). Deleting a record from its own page goes back to its table.

- **R67.** Saving an edit never silently overwrites someone else's. If the record was changed after the form was opened, the save is refused and nothing is stored. The form stays open with what was typed, and says who changed the record and when. It offers two choices: "Load their version", which replaces what was typed with the record as it is now, and "Save mine anyway", which saves the whole form over it. If the record changes yet again before "Save mine anyway", the form asks again. This covers organizations, contacts, deals and activities, and also a change the same person made in another window. If the record has been deleted, the form says so.

## Dates and times

- **R65.** "Today" is the user's own local date, from the time zone their browser sends with each request, whatever the server's clock is set to. It decides what's late, overdue and upcoming, the month a figure counts as "this month", and the close date set when a deal is won or lost. A request with no time zone, or one the backend doesn't know, is refused instead of being guessed at. Times are stored in UTC, and shown and typed in the user's local time. Close dates and follow-up dates are plain dates, the same for everyone.

## Design decisions

- **Concern 10. Teammates in different time zones.** "Today" belongs to each person, so for a few hours a day two people can see different figures: a deal can be late for one and not yet for the other. That's expected.
- **Concern 16. Two people working on the same record.** Saving a form saves all its fields, so without a check it could undo a teammate's change made while the form was open. R67 stops that by asking the person, not by merging the two versions. Ticking "Done" and dragging a deal are never refused, because they change only what they're about and the last one wins, but they count as changes for a form that's open. A teammate's changes show when a page is opened, or when the user comes back to its window.

## Visual design

**Tables.** A panel with the search box and Add button above, a muted header row, tall rows with alternating shading instead of lines, an arrow on the sorted column, and Edit and Delete as icon buttons with labels for screen readers.

**Record pages.** A header panel with the name, tags, key facts and buttons; then two columns, with details and linked records on the left and the timeline on the right. "Added by Ed Donner, 14 Dec 2026" is in muted text at the end of the details, with "Last changed by" under it in the same style. Each timeline entry has an icon in its type's color, and the name of who added it in muted text beside the date and time.
