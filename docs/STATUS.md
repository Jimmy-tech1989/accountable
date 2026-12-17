# Status

No code has been written yet.

## Done

- `docs/intent.md` refined with the user's answers (2026-12-14): what happens to linked records on delete, the usual probability for each stage, required fields, close date set when a deal is won or lost, the dashboard charts covering the last 12 months, activities linked to a contact, a deal or both, and a combined timeline on the organization page.
- `docs/spec.md` written (2026-12-14): 12 concerns with proposed answers at the top, requirements R1 to R48, and the design (data model, API, frontend libraries and pages, visual design following the brand skill, testing).
- Three mockups of the dashboard and pipeline in `docs/mockups/` (2026-12-14): A "Sidebar desk" (Midnight sidebar, balanced grid), B "Pipeline first" (top bar, stage blocks as the dashboard hero, colored column headers), C "Midnight hero" (icon rail, dark hero with the revenue chart, tinted columns). Each has an HTML file and a full-page screenshot; they share `data.js`.
- Mockup C chosen by the user (2026-12-14) and recorded in `docs/spec.md` under Visual design; the dashboard and pipeline design there now follows it.

- `docs/plan.md` written (2026-12-17): files that change, seven phases of work, risks, and the unit, end-to-end and by-hand proof. Code grouped by part of the app (`backend/app/crm/`, `frontend/src/features/`), styled with CSS Modules; this replaces the spec's repo layout.

## Next

- Phase 1 of `docs/plan.md`: skeleton and commands.
