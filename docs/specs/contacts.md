# Spec: Contacts

Part of the spec. `docs/spec.md` has the summary and the index. What all records share is in `records.md`.

## The record

- **R8.** Contact: name (required), email, phone, job title, organization (optional), status (lead, qualified or customer; defaults to lead).

## Deleting

- **R19.** Deleting a contact deletes every activity linked to it, including ones also linked to a deal, and clears it as main contact on its deals.

## Table

- **R23.** Contacts table: name, organization, job title, email, phone, status. A status filter (All, Lead, Qualified, Customer) sits next to the search box and shows a count for each.

## Contact page

- **R26.** Contact page: their details, a link to their organization, their deals as main contact, and their timeline, newest first. "Log activity", Edit and Delete buttons.

## Design decisions

- **Concern 11. Deleting a contact also deletes some deal history.** An activity linked to both a contact and a deal goes when either goes. The delete dialog says how many activities will go, so it's never a surprise.
