"""Contacts: the people we deal with, at lead, qualified or customer status."""

from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, Engine, func, select

from app.crm.activities import timeline
from app.crm.deals import deal_rows
from app.crm.schemas import ContactIn, RecordId, Status, field_error, not_found
from app.crm.tables import activities, contacts, deals, organizations
from app.db import get_engine, today, writing

router = APIRouter(tags=["contacts"])


def contact_query():
    return (
        select(contacts, organizations.c.name.label("organization_name"))
        .select_from(contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id))
        .order_by(contacts.c.name, contacts.c.id)
    )


def to_dict(row) -> dict:
    data = dict(row._mapping)
    data.pop("created_at", None)
    data.pop("updated_at", None)
    return data


def contact_rows(conn: Connection, where=None) -> list[dict]:
    query = contact_query()
    if where is not None:
        query = query.where(where)
    return [to_dict(r) for r in conn.execute(query)]


def get_contact(conn: Connection, contact_id: int) -> dict:
    rows = contact_rows(conn, contacts.c.id == contact_id)
    if not rows:
        raise not_found("Contact")
    return rows[0]


def check_links(conn: Connection, body: ContactIn) -> None:
    if body.organization_id is not None and conn.execute(
        select(organizations.c.id).where(organizations.c.id == body.organization_id)
    ).first() is None:
        raise field_error("organization_id", "That organization no longer exists")


@router.get("/contacts")
def list_contacts(status: Status | None = None, engine: Engine = Depends(get_engine)) -> list[dict]:
    with engine.connect() as conn:
        return contact_rows(conn, contacts.c.status == status if status else None)


@router.post("/contacts", status_code=201)
def create_contact(body: ContactIn, engine: Engine = Depends(get_engine)) -> dict:
    with writing(engine) as conn:
        check_links(conn, body)
        new_id = conn.execute(contacts.insert().values(**body.model_dump())).inserted_primary_key[0]
        return get_contact(conn, new_id)


@router.get("/contacts/{contact_id}")
def read_contact(contact_id: RecordId, engine: Engine = Depends(get_engine), on: date = Depends(today)) -> dict:
    with engine.connect() as conn:
        contact = get_contact(conn, contact_id)
        contact["deals"] = deal_rows(conn, on, deals.c.contact_id == contact_id)
        contact["timeline"] = timeline(conn, on, contact_ids=[contact_id])
        return contact


@router.put("/contacts/{contact_id}")
def update_contact(contact_id: RecordId, body: ContactIn, engine: Engine = Depends(get_engine)) -> dict:
    with writing(engine) as conn:
        get_contact(conn, contact_id)
        check_links(conn, body)
        conn.execute(contacts.update().where(contacts.c.id == contact_id).values(**body.model_dump()))
        return get_contact(conn, contact_id)


@router.delete("/contacts/{contact_id}", status_code=204)
def delete_contact(contact_id: RecordId, engine: Engine = Depends(get_engine)) -> None:
    # The database deletes the contact's activities and clears it as main contact (R19).
    with writing(engine) as conn:
        get_contact(conn, contact_id)
        conn.execute(contacts.delete().where(contacts.c.id == contact_id))


@router.get("/contacts/{contact_id}/delete-impact")
def contact_delete_impact(contact_id: RecordId, engine: Engine = Depends(get_engine)) -> dict:
    with engine.connect() as conn:
        contact = get_contact(conn, contact_id)

        def count(table, col) -> int:
            return conn.execute(select(func.count()).select_from(table).where(col == contact_id)).scalar_one()

        return {
            "name": contact["name"],
            "activities": count(activities, activities.c.contact_id),
            "deals": count(deals, deals.c.contact_id),
        }
