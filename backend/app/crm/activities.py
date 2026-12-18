"""Activities: notes, calls, emails, and the stage-change entries the app writes.

`timeline` is the query the organization, contact and deal pages use.
"""

from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import Connection, Engine, and_, false, or_, select

from app.crm.schemas import ActivityIn, DoneIn, RecordId, field_error, not_found
from app.crm.tables import activities, contacts, deals
from app.db import get_engine, today, writing

router = APIRouter(tags=["activities"])


def activity_query():
    return (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            )
        )
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    )


def is_overdue(follow_up_date: date | None, done: bool, on: date) -> bool:
    """R15: not done, and its date is before today."""
    return follow_up_date is not None and not done and follow_up_date < on


def to_dict(row, on: date) -> dict:
    data = dict(row._mapping)
    data.pop("created_at", None)
    data.pop("updated_at", None)
    data["overdue"] = data["type"] != "stage_change" and is_overdue(data["follow_up_date"], data["done"], on)
    return data


def timeline(conn: Connection, on: date, contact_ids=(), deal_ids=()) -> list[dict]:
    """Every activity linked to any of the contacts or deals, newest first."""
    conditions = []
    if contact_ids:
        conditions.append(activities.c.contact_id.in_(list(contact_ids)))
    if deal_ids:
        conditions.append(activities.c.deal_id.in_(list(deal_ids)))
    where = or_(*conditions) if conditions else false()
    return [to_dict(r, on) for r in conn.execute(activity_query().where(where))]


def get_activity(conn: Connection, activity_id: int, on: date) -> dict:
    row = conn.execute(activity_query().where(activities.c.id == activity_id)).first()
    if row is None:
        raise not_found("Activity")
    return to_dict(row, on)


def check_links(conn: Connection, body: ActivityIn) -> None:
    if body.contact_id is not None and conn.execute(
        select(contacts.c.id).where(contacts.c.id == body.contact_id)
    ).first() is None:
        raise field_error("contact_id", "That contact no longer exists")
    if body.deal_id is not None and conn.execute(
        select(deals.c.id).where(deals.c.id == body.deal_id)
    ).first() is None:
        raise field_error("deal_id", "That deal no longer exists")


def editable(conn: Connection, activity_id: int) -> None:
    row = conn.execute(select(activities.c.type).where(activities.c.id == activity_id)).first()
    if row is None:
        raise not_found("Activity")
    if row.type == "stage_change":
        raise HTTPException(409, detail="Stage changes are written by the app and can't be changed")


def stage_change_entry(conn: Connection, deal_id: int, old: str, new: str, at: datetime) -> None:
    """R12: an entry such as "Moved from Proposal to Negotiation" on the deal, dated now."""
    conn.execute(
        activities.insert().values(
            type="stage_change",
            deal_id=deal_id,
            description=f"Moved from {old.capitalize()} to {new.capitalize()}",
            occurred_at=at,
        )
    )


@router.get("/activities")
def list_activities(
    contact_id: RecordId | None = None,
    deal_id: RecordId | None = None,
    engine: Engine = Depends(get_engine),
    on: date = Depends(today),
) -> list[dict]:
    query = activity_query()
    conditions = []
    if contact_id is not None:
        conditions.append(activities.c.contact_id == contact_id)
    if deal_id is not None:
        conditions.append(activities.c.deal_id == deal_id)
    if conditions:
        query = query.where(and_(*conditions))
    with engine.connect() as conn:
        return [to_dict(r, on) for r in conn.execute(query)]


@router.post("/activities", status_code=201)
def create_activity(
    body: ActivityIn,
    engine: Engine = Depends(get_engine),
    on: date = Depends(today),
) -> dict:
    with writing(engine) as conn:
        check_links(conn, body)
        new_id = conn.execute(activities.insert().values(**body.model_dump())).inserted_primary_key[0]
        return get_activity(conn, new_id, on)


@router.put("/activities/{activity_id}")
def update_activity(
    activity_id: RecordId,
    body: ActivityIn,
    engine: Engine = Depends(get_engine),
    on: date = Depends(today),
) -> dict:
    with writing(engine) as conn:
        editable(conn, activity_id)
        check_links(conn, body)
        conn.execute(activities.update().where(activities.c.id == activity_id).values(**body.model_dump()))
        return get_activity(conn, activity_id, on)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: RecordId, engine: Engine = Depends(get_engine)) -> None:
    with writing(engine) as conn:
        editable(conn, activity_id)
        conn.execute(activities.delete().where(activities.c.id == activity_id))


@router.patch("/activities/{activity_id}/done")
def set_done(
    activity_id: RecordId,
    body: DoneIn,
    engine: Engine = Depends(get_engine),
    on: date = Depends(today),
) -> dict:
    with writing(engine) as conn:
        editable(conn, activity_id)
        conn.execute(activities.update().where(activities.c.id == activity_id).values(done=body.done))
        return get_activity(conn, activity_id, on)
