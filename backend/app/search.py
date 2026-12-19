"""The search in the top bar (R60 to R62)."""

import unicodedata
from collections.abc import Iterable

from fastapi import APIRouter
from sqlalchemy import select

from app.crm.tables import contacts, deals, organizations
from app.db import Db

router = APIRouter(tags=["search"])

SHOWN_PER_GROUP = 5


def _comparable(text: str) -> str:
    """The same for any case, and however an accented letter is typed."""
    folded = unicodedata.normalize("NFC", text).casefold()
    return unicodedata.normalize("NFC", folded)


def _without_accents(text: str) -> str:
    """For sorting, so "Élan" comes among the Es."""
    letters = unicodedata.normalize("NFD", _comparable(text))
    return "".join(letter for letter in letters if not unicodedata.combining(letter))


def _matches(rows: Iterable[dict], text: str) -> dict:
    """The first few rows with `text` in their name, best first, and how many there are in all."""
    wanted = _comparable(text.strip())
    if not wanted:
        return {"found": 0, "results": []}
    found = [row for row in rows if wanted in _comparable(row["name"])]
    found.sort(
        key=lambda row: (not _comparable(row["name"]).startswith(wanted), _without_accents(row["name"]), row["id"])
    )
    return {"found": len(found), "results": found[:SHOWN_PER_GROUP]}


# Matching is done here and not in SQL, because SQLite and Postgres disagree about case and order (concern 21).
@router.get("/search")
def search(engine: Db, q: str = "") -> dict:
    organization_name = organizations.c.name.label("organization_name")
    queries = {
        "organizations": select(organizations.c.id, organizations.c.name),
        "contacts": select(contacts.c.id, contacts.c.name, organization_name).select_from(
            contacts.outerjoin(organizations)
        ),
        "deals": select(deals.c.id, deals.c.name, deals.c.stage, organization_name).select_from(
            deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        ),
    }
    with engine.connect() as conn:
        return {kind: _matches(map(dict, conn.execute(query).mappings()), q) for kind, query in queries.items()}
