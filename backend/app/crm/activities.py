"""Activities: notes, calls, emails, and the stage-change entries the app writes.

`timeline` is the query the organization, contact and deal pages use.
"""

from datetime import date, datetime

from fastapi import APIRouter, HTTPException
from sqlalchemy import Connection, and_, false, or_, select

from app.crm.schemas import (
    ActivityEdit,
    ActivityIn,
    DoneIn,
    RecordId,
    check_version,
    field_error,
    not_found,
    record,
    save_change,
    with_people,
)
from app.crm.tables import activities, added, contacts, deals
from app.db import Db, Now, Today, insert_row, writing
from app.people import Me, Person

router = APIRouter(tags=["activities"])


def activity_query():
    query = (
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
    return with_people(query, activities)


def is_overdue(follow_up_date: date | None, done: bool, on: date) -> bool:
    """R15: not done, and its date is before today."""
    return follow_up_date is not None and not done and follow_up_date < on


def to_dict(row, on: date) -> dict:
    data = record(row)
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
    if (
        body.contact_id is not None
        and conn.execute(select(contacts.c.id).where(contacts.c.id == body.contact_id)).first() is None
    ):
        raise field_error("contact_id", "That contact no longer exists")
    if body.deal_id is not None and conn.execute(select(deals.c.id).where(deals.c.id == body.deal_id)).first() is None:
        raise field_error("deal_id", "That deal no longer exists")


def get_editable(conn: Connection, activity_id: int, on: date) -> dict:
    activity = get_activity(conn, activity_id, on)
    if activity["type"] == "stage_change":
        raise HTTPException(409, detail="Stage changes are written by the app and can't be changed")
    return activity


def stage_change_entry(conn: Connection, deal_id: int, old: str, new: str, me: Person, at: datetime) -> None:
    """R12: an entry such as "Moved from Proposal to Negotiation" on the deal, dated now and added by the mover."""
    conn.execute(
        activities.insert().values(
            type="stage_change",
            deal_id=deal_id,
            description=f"Moved from {old.capitalize()} to {new.capitalize()}",
            occurred_at=at,
            **added(me.id, at),
        )
    )


@router.get("/activities")
def list_activities(
    engine: Db,
    on: Today,
    contact_id: RecordId | None = None,
    deal_id: RecordId | None = None,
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
    engine: Db,
    on: Today,
    me: Me,
    at: Now,
) -> dict:
    with writing(engine) as conn:
        check_links(conn, body)
        new_id = insert_row(conn, activities, **body.model_dump(), **added(me.id, at))
        return get_activity(conn, new_id, on)


@router.put("/activities/{activity_id}")
def update_activity(
    activity_id: RecordId,
    body: ActivityEdit,
    engine: Db,
    on: Today,
    me: Me,
    at: Now,
) -> dict:
    with writing(engine) as conn:
        current = get_editable(conn, activity_id, on)
        check_version(current, body.version)
        check_links(conn, body)
        save_change(conn, activities, current, me, at, **body.model_dump(exclude={"version"}))
        return get_activity(conn, activity_id, on)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: RecordId, engine: Db, on: Today) -> None:
    with writing(engine) as conn:
        get_editable(conn, activity_id, on)
        conn.execute(activities.delete().where(activities.c.id == activity_id))


@router.patch("/activities/{activity_id}/done")
def set_done(
    activity_id: RecordId,
    body: DoneIn,
    engine: Db,
    on: Today,
    me: Me,
    at: Now,
) -> dict:
    with writing(engine) as conn:
        current = get_editable(conn, activity_id, on)
        save_change(conn, activities, current, me, at, done=body.done)
        return get_activity(conn, activity_id, on)
