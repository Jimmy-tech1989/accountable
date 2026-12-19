# Spec: Deals

Part of the spec. `docs/spec.md` has the summary and the index. What all records share is in `records.md`, and the board is in `pipeline.md`.

## The record

- **R9.** Deal: name (required), organization (optional), main contact (optional), stage (required; New, Qualified, Proposal, Negotiation, Won or Lost), value in US dollars (required, from zero to $10 billion, whole cents), probability of close (a whole number, 0 to 100 percent), close date (optional, expected or actual), and its place in its pipeline column.

## Stages, probability and close date

- **R11.** The usual probabilities are New 10%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%. A new deal starts with its stage's usual probability unless one is typed. When a deal's stage changes, its probability becomes the new stage's usual one, except as in concern 6. In the deal form, changing the stage and then changing it back brings back the deal's own probability.
- **R12.** When an existing deal's stage changes, by a drag or in the form, the app writes a stage-change activity on the deal, such as "Moved from Proposal to Negotiation", dated now.
- **R13.** When a deal moves to Won or Lost, its close date becomes today, unless the same save gives it a different date. A deal created as Won or Lost with no close date gets today. The date can be edited after, but a Won or Lost deal always has one: clearing it keeps the date it had. The contact's status doesn't change.
- **R14.** A deal is late when its stage is New, Qualified, Proposal or Negotiation and its close date is before today, meaning the user's own today (R65).

## Deleting

- **R20.** Deleting a deal deletes every activity linked to it, including ones also linked to a contact, and its stage-change entries.

## Table

- **R24.** Deals table: name, organization, main contact, stage, value, probability, close date. Late deals show a "Late" tag next to the close date, and the line under the page title says how many deals there are and how many are running late.

## Deal page

- **R27.** Deal page: its details (stage, value, probability, expected revenue, close date, organization, main contact, Late tag if late), and its timeline, newest first, with its stage-change entries. "Log activity", Edit and Delete buttons. An activity logged just after a stage change appears above it.

## Design decisions

- **Concern 6. A value typed in the same save as a stage change wins.** A typed probability is kept over the new stage's usual one, and a typed close date is kept over today.
- **Concern 8. A deal's main contact can be from another organization.** The contact picker lists the deal's organization's contacts first, but any contact is allowed.
