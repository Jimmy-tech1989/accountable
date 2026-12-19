# Spec: Activities and follow-ups

Part of the spec. `docs/spec.md` has the summary and the index. What all records share is in `records.md`.

## The record

- **R10.** Activity: type (note, call, email, or stage change written by the app), contact and/or deal (at least one), description (required), date and time (required), follow-up date (optional), done (yes or no, only meaningful with a follow-up date).
- **R15.** A follow-up is overdue when it isn't done and its date is before today, and upcoming when it isn't done and its date is today or later. "Today" is the user's own (R65).

## Timeline and logging

- **R28.** A timeline entry shows its type, description, date and time, who added it, the contact and/or deal it's linked to (as links, leaving out the page it's on), and its follow-up date with a "Done" checkbox, marked overdue if it is. Notes, calls and emails have Edit and Delete; stage-change entries don't.
- **R29.** "Log activity" from a contact or deal opens a form with that contact or deal already filled in. The other link can be added. From a contact, the deal picker lists that contact's deals first. From a deal, the contact picker lists the contacts at the deal's organization first.

## Design decisions

- **Concern 4. Activity date and time.** Activities store a date and time, so entries from the same day stay in order. The form shows both, starting at now. A cleared time means now, or the activity's own time when editing. An untouched date and time keep their seconds.
- **Concern 5. Stage-change entries.** They're a fourth activity type, written by the app, added by the person who moved the deal, and linked to the deal only. They can't be created, edited or deleted by hand, they're never counted as follow-ups, and they're deleted with their deal.
