# Spec: Search

Part of the spec. `docs/spec.md` has the summary and the index. This is the search box in the top bar. The one above each table only filters that table, and is in `records.md` (R21).

## Requirements

- **R60.** A search box in the top bar, on every page, finds organizations, contacts and deals. Results appear in a list under it as you type, after a short pause.
- **R61.** It matches any part of a record's name, in any case, accented letters included: "élan" finds "Élan". Spaces at either end are ignored, and characters such as % and _ are ordinary text. Other fields, such as emails and notes, aren't searched.
- **R62.** Results are grouped as Organizations, Contacts and Deals, up to five in each. Names that start with the text come first, then the rest, each in alphabetical order. When a group has more, it says so, as in "5 of 12 shown". A contact or deal shows its organization beside its name, and a deal its stage tag. Choosing a result opens its page and clears the box. The arrow keys, Enter and Escape work. If nothing matches, the list says "Nothing found for" and the text. If the search fails, it says so, and never shows that as nothing found.

## Design decisions

- **Concern 21. The same results on both databases.** SQLite and Postgres disagree about case and the order of names: SQLite only ignores case for the letters A to Z. So the matching and ordering must not be left to either database's defaults. The plan says how.

## Visual design

The box is in the panel color, at the left of the top bar, with a search icon and the hint "Search organizations, contacts and deals". The results list is a rounded box under it, in the `--popover` color, with small muted group headings.
