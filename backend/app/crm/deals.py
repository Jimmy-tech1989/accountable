"""Deals: stage rules (R11 to R14), board moves (R31) and the deal routes.

The rules are plain functions so they can be tested on their own. Every route
that changes a stage saves the stage, probability, close date, board places and
stage-change entry in one transaction.
"""

from datetime import date, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, Engine, func, select

from app.crm.activities import stage_change_entry, timeline
from app.crm.schemas import DealIn, MoveIn, RecordId, field_error, not_found
from app.crm.tables import OPEN_STAGES, activities, contacts, deals, organizations
from app.db import get_engine, now, today, writing

router = APIRouter(tags=["deals"])

USUAL_PROBABILITY = {"new": 10, "qualified": 20, "proposal": 40, "negotiation": 70, "won": 100, "lost": 0}
CLOSED_STAGES = ("won", "lost")


# Rules


def expected_cents(value_cents: int, probability: int) -> int:
    """Value times probability, rounded half up to whole cents."""
    return (value_cents * probability + 50) // 100


def is_late(stage: str, close_date: date | None, on: date) -> bool:
    """R14: open, with a close date before today."""
    return stage in OPEN_STAGES and close_date is not None and close_date < on


def probability_for(stage: str, given: int | None) -> int:
    """R11 and concern 6: a probability given wins, otherwise the stage's usual one."""
    return given if given is not None else USUAL_PROBABILITY[stage]


def close_date_for_change(new_stage: str, old_close: date | None, given: date | None, on: date) -> date | None:
    """R13: moving to Won or Lost sets the close date to today, unless the same save gives another date."""
    if new_stage in CLOSED_STAGES and given in (None, old_close):
        return on
    return given


def place(ids: list[int], deal_id: int, position: int) -> list[int]:
    """The column's new order with the deal at `position` (clamped to the column)."""
    rest = [i for i in ids if i != deal_id]
    position = max(0, min(position, len(rest)))
    return rest[:position] + [deal_id] + rest[position:]


# Queries


def deal_query():
    return (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .select_from(
            deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
                contacts, deals.c.contact_id == contacts.c.id
            )
        )
        .order_by(deals.c.position, deals.c.id)
    )


def to_dict(row, on: date) -> dict:
    data = dict(row._mapping)
    data.pop("created_at", None)
    data.pop("updated_at", None)
    data["late"] = is_late(data["stage"], data["close_date"], on)
    data["expected_cents"] = expected_cents(data["value_cents"], data["probability"])
    return data


def deal_rows(conn: Connection, on: date, where=None) -> list[dict]:
    query = deal_query()
    if where is not None:
        query = query.where(where)
    return [to_dict(r, on) for r in conn.execute(query)]


def get_deal(conn: Connection, deal_id: int, on: date) -> dict:
    rows = deal_rows(conn, on, deals.c.id == deal_id)
    if not rows:
        raise not_found("Deal")
    return rows[0]


def column_ids(conn: Connection, stage: str) -> list[int]:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return [r.id for r in conn.execute(query)]


def renumber(conn: Connection, ids: list[int]) -> None:
    for position, deal_id in enumerate(ids):
        conn.execute(deals.update().where(deals.c.id == deal_id).values(position=position))


def check_links(conn: Connection, body: DealIn) -> None:
    if body.organization_id is not None and conn.execute(
        select(organizations.c.id).where(organizations.c.id == body.organization_id)
    ).first() is None:
        raise field_error("organization_id", "That organization no longer exists")
    if body.contact_id is not None and conn.execute(
        select(contacts.c.id).where(contacts.c.id == body.contact_id)
    ).first() is None:
        raise field_error("contact_id", "That contact no longer exists")


def change_stage(conn: Connection, deal: dict, new_stage: str, position: int, at: datetime) -> None:
    """Take the deal out of its column, put it in the new one at `position`, and write the entry."""
    old_stage = deal["stage"]
    renumber(conn, [i for i in column_ids(conn, old_stage) if i != deal["id"]])
    conn.execute(deals.update().where(deals.c.id == deal["id"]).values(stage=new_stage))
    renumber(conn, place(column_ids(conn, new_stage), deal["id"], position))
    stage_change_entry(conn, deal["id"], old_stage, new_stage, at)


# Routes


@router.get("/deals")
def list_deals(engine: Engine = Depends(get_engine), on: date = Depends(today)) -> list[dict]:
    with engine.connect() as conn:
        return deal_rows(conn, on)


@router.post("/deals", status_code=201)
def create_deal(body: DealIn, engine: Engine = Depends(get_engine), on: date = Depends(today)) -> dict:
    with writing(engine) as conn:
        check_links(conn, body)
        values = body.model_dump()
        values["probability"] = probability_for(body.stage, body.probability)
        if body.stage in CLOSED_STAGES and body.close_date is None:
            values["close_date"] = on
        new_id = conn.execute(deals.insert().values(**values, position=0)).inserted_primary_key[0]
        # Concern 7: a new deal starts at the top of its column.
        renumber(conn, place(column_ids(conn, body.stage), new_id, 0))
        return get_deal(conn, new_id, on)


@router.get("/deals/{deal_id}")
def read_deal(deal_id: RecordId, engine: Engine = Depends(get_engine), on: date = Depends(today)) -> dict:
    with engine.connect() as conn:
        deal = get_deal(conn, deal_id, on)
        deal["timeline"] = timeline(conn, on, deal_ids=[deal_id])
        return deal


@router.put("/deals/{deal_id}")
def update_deal(
    deal_id: RecordId,
    body: DealIn,
    engine: Engine = Depends(get_engine),
    on: date = Depends(today),
    at: datetime = Depends(now),
) -> dict:
    with writing(engine) as conn:
        old = get_deal(conn, deal_id, on)
        check_links(conn, body)
        values = body.model_dump(exclude={"stage"})
        if body.stage != old["stage"]:
            values["probability"] = probability_for(body.stage, body.probability)
            values["close_date"] = close_date_for_change(body.stage, old["close_date"], body.close_date, on)
            # Concern 7: a stage change from a form puts the deal at the top of its new column.
            change_stage(conn, old, body.stage, 0, at)
        else:
            if body.probability is None:
                values["probability"] = old["probability"]
            if body.stage in CLOSED_STAGES and body.close_date is None:
                # Won revenue counts in the month of its close date, so a closed deal always has one.
                values["close_date"] = old["close_date"] or on
        conn.execute(deals.update().where(deals.c.id == deal_id).values(**values))
        return get_deal(conn, deal_id, on)


@router.post("/deals/{deal_id}/move")
def move_deal(
    deal_id: RecordId,
    body: MoveIn,
    engine: Engine = Depends(get_engine),
    on: date = Depends(today),
    at: datetime = Depends(now),
) -> list[dict]:
    """Move a card on the board. Returns every deal, in board order, to replace the client's cache."""
    with writing(engine) as conn:
        deal = get_deal(conn, deal_id, on)
        if body.stage == deal["stage"]:
            renumber(conn, place(column_ids(conn, body.stage), deal_id, body.position))
        else:
            change_stage(conn, deal, body.stage, body.position, at)
            conn.execute(
                deals.update()
                .where(deals.c.id == deal_id)
                .values(
                    probability=USUAL_PROBABILITY[body.stage],
                    close_date=on if body.stage in CLOSED_STAGES else deal["close_date"],
                )
            )
        return deal_rows(conn, on)


@router.delete("/deals/{deal_id}", status_code=204)
def delete_deal(deal_id: RecordId, engine: Engine = Depends(get_engine), on: date = Depends(today)) -> None:
    with writing(engine) as conn:
        deal = get_deal(conn, deal_id, on)
        conn.execute(deals.delete().where(deals.c.id == deal_id))
        renumber(conn, column_ids(conn, deal["stage"]))


@router.get("/deals/{deal_id}/delete-impact")
def deal_delete_impact(deal_id: RecordId, engine: Engine = Depends(get_engine), on: date = Depends(today)) -> dict:
    with engine.connect() as conn:
        deal = get_deal(conn, deal_id, on)
        count = conn.execute(
            select(func.count()).select_from(activities).where(activities.c.deal_id == deal_id)
        ).scalar_one()
        return {"name": deal["name"], "activities": count}
