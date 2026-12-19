# Spec: Accountable

This is a short summary of the whole product as it stands today, with an index of the files in `docs/specs/` that hold the detail: what it does and how it's built. Together they're the authority on what Accountable should do, and a change that alters the product updates them. The stack is in `docs/TECH_STACK.md` and the look follows the brand skill (`.claude/skills/brand/SKILL.md`).

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system. Today it's a complete sales CRM for a small team, who share it on the web: everyone signs in, works on the same records and can do everything. It will grow into a full Business OS, including ERP. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, recent activity, and the follow-ups that are overdue or coming up.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by dragging.
- **Deals**: the potential sales, with their stage, value and close date.
- **Contacts**: the people we deal with, including leads and customers.
- **Organizations**: the companies we do business with.

A bar across the top of every page has a search box that finds any organization, contact or deal, and a menu under the user's initials with the theme, changing their password and signing out.

It keeps four kinds of record: organizations, contacts, deals and activities. An organization has many contacts and deals. A lead is a contact with the lead status, so there's no separate list of leads. An activity is something that happened, or needs to happen, with a contact or a deal. Each one shows who added it.

## Index

Read the files for the areas you're working on.

| File | What it covers | Requirements | Concerns |
| --- | --- | --- | --- |
| `docs/specs/running.md` | Starting it, settings, the database and migrations, sample data, setting up Supabase, Render | R1 to R6, R43, R63, R64 | 9, 12, 19, 22 |
| `docs/specs/accounts.md` | Signing in and out, who added what, people's names, the user menu, changing a password | R54 to R59, R66 | 17, 18, 23 |
| `docs/specs/search.md` | The search box in the top bar | R60 to R62 | 21 |
| `docs/specs/records.md` | What all records share: validation, deleting, tables, forms, "today" and time zones, two people editing, the layout of tables and record pages | R16, R17, R21, R65, R67 | 10, 16 |
| `docs/specs/organizations.md` | Organizations: fields, deleting, table, page | R7, R18, R22, R25 | none |
| `docs/specs/contacts.md` | Contacts and leads: fields, deleting, table, page | R8, R19, R23, R26 | 11 |
| `docs/specs/deals.md` | Deals: fields, stages, probability, close date, late deals, deleting, table, page | R9, R11 to R14, R20, R24, R27 | 6, 8 |
| `docs/specs/activities.md` | Activities, the timeline, follow-ups, "Log activity" | R10, R15, R28, R29 | 4, 5 |
| `docs/specs/pipeline.md` | The board: columns, dragging, totals, its look | R30 to R34 | 7 |
| `docs/specs/dashboard.md` | Headline figures, charts, funnel, recent activity, follow-ups list, its look | R35 to R42 | 3 |
| `docs/specs/look-and-feel.md` | Every page: brand, colors, type, layout, wording, load errors, light and dark mode | R44 to R53 | 1, 2, 13, 14, 15 |
| `docs/specs/architecture.md` | Repo layout, data model, API, frontend libraries, page addresses, testing | none | 20 |

## Numbering

The numbers are permanent, because code comments and tests cite them: `R13` is a requirement, and `concern 6` is a design decision: a choice that isn't obvious from the requirements. The index says which file has each one. New ones go at the end of the numbering, which runs across all the files, and old numbers aren't reused. A test that cites a "criterion" means a success criterion in `docs/changes/mvp/intent.md`.

## Not in the product

- Roles and permissions: everyone who signs in can do everything
- A sign-up page, a reset for a forgotten password, and signing in with Google or a magic link
- A full history of changes: a record keeps only who added it and who last changed it
- Live updates while a teammate works, and merging two people's edits to the same record
- Use without an internet connection
- A phone layout
- AI features
- Email, calendar or phone integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags or custom fields, and changing the pipeline stages
- Importing or exporting data
