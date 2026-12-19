# Spec: What all records share

Part of the spec. `docs/spec.md` has the summary and the index. Each kind of record has its own file: `organizations.md`, `contacts.md`, `deals.md` and `activities.md`.

## Validation

- **R16.** The backend validates everything, and the forms check the same rules before saving: required fields, a valid email and a valid website address if given, the limits on value and probability in R9, and at least one of contact or deal on an activity. The forms also point out a half-typed date or time, and a year that isn't four digits, so neither is saved as no date. An error says which field and why, in plain words.

## Deleting

- **R17.** Every delete asks first, in a dialog that names the record and says what will happen to linked records, with counts. For example: "Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept, with no organization."

## Tables

- **R21.** Each table has a search box that matches any shown text column as you type (numbers, money and dates aren't searched), columns sorted by clicking their headings (click again to reverse), an "Add" button, and Edit and Delete on each row. Clicking a row opens the record's page. Stage sorts in pipeline order, and status as lead, qualified, customer.

## Adding and editing

Adding and editing happen in a dialog over the current page, so the user doesn't lose their place. After saving, the dialog closes, the lists refresh and a short message confirms it ("Deal saved"). Deleting a record from its own page goes back to its table.

## Visual design

**Tables.** A panel with the search box and Add button above, a muted header row, tall rows with alternating shading instead of lines, an arrow on the sorted column, and Edit and Delete as icon buttons with labels for screen readers.

**Record pages.** A header panel with the name, tags, key facts and buttons; then two columns, with details and linked records on the left and the timeline on the right. Each timeline entry has an icon in its type's color.
