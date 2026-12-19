"""Organizations: the companies we do business with."""

from fastapi import APIRouter
from sqlalchemy import BigInteger, Connection, cast, func, select

from app.crm.activities import timeline
from app.crm.contacts import contact_rows
from app.crm.deals import deal_rows
from app.crm.schemas import (
    OrganizationEdit,
    OrganizationIn,
    RecordId,
    check_version,
    not_found,
    record,
    save_change,
    with_people,
)
from app.crm.tables import OPEN_STAGES, added, contacts, deals, organizations
from app.db import Db, Now, Today, insert_row, writing
from app.people import Me

router = APIRouter(tags=["organizations"])


def organization_query():
    """Each organization with its contact count, open-deal count and open value (R22)."""
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("contact_count"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    open_deals = (
        select(
            deals.c.organization_id,
            func.count().label("open_deal_count"),
            # Postgres adds up 64-bit integers as a decimal.
            cast(func.sum(deals.c.value_cents), BigInteger).label("open_value_cents"),
        )
        .where(deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = (
        select(
            organizations,
            func.coalesce(contact_counts.c.contact_count, 0).label("contact_count"),
            func.coalesce(open_deals.c.open_deal_count, 0).label("open_deal_count"),
            func.coalesce(open_deals.c.open_value_cents, 0).label("open_value_cents"),
        )
        .select_from(
            organizations.outerjoin(contact_counts, contact_counts.c.organization_id == organizations.c.id).outerjoin(
                open_deals, open_deals.c.organization_id == organizations.c.id
            )
        )
        .order_by(organizations.c.name, organizations.c.id)
    )
    return with_people(query, organizations)


def get_organization(conn: Connection, organization_id: int) -> dict:
    row = conn.execute(organization_query().where(organizations.c.id == organization_id)).first()
    if row is None:
        raise not_found("Organization")
    return record(row)


@router.get("/organizations")
def list_organizations(engine: Db) -> list[dict]:
    with engine.connect() as conn:
        return [record(r) for r in conn.execute(organization_query())]


@router.post("/organizations", status_code=201)
def create_organization(body: OrganizationIn, engine: Db, me: Me, at: Now) -> dict:
    with writing(engine) as conn:
        new_id = insert_row(conn, organizations, **body.model_dump(), **added(me.id, at))
        return get_organization(conn, new_id)


@router.get("/organizations/{organization_id}")
def read_organization(organization_id: RecordId, engine: Db, on: Today) -> dict:
    with engine.connect() as conn:
        org = get_organization(conn, organization_id)
        org["contacts"] = contact_rows(conn, contacts.c.organization_id == organization_id)
        org["deals"] = deal_rows(conn, on, deals.c.organization_id == organization_id)
        # R25: every activity on any of its contacts or deals.
        org["timeline"] = timeline(
            conn,
            on,
            contact_ids=[c["id"] for c in org["contacts"]],
            deal_ids=[d["id"] for d in org["deals"]],
        )
        return org


@router.put("/organizations/{organization_id}")
def update_organization(organization_id: RecordId, body: OrganizationEdit, engine: Db, me: Me, at: Now) -> dict:
    with writing(engine) as conn:
        current = get_organization(conn, organization_id)
        check_version(current, body.version)
        save_change(conn, organizations, current, me, at, **body.model_dump(exclude={"version"}))
        return get_organization(conn, organization_id)


@router.delete("/organizations/{organization_id}", status_code=204)
def delete_organization(organization_id: RecordId, engine: Db) -> None:
    # The database clears the organization on its contacts and deals (R18).
    with writing(engine) as conn:
        get_organization(conn, organization_id)
        conn.execute(organizations.delete().where(organizations.c.id == organization_id))


@router.get("/organizations/{organization_id}/delete-impact")
def organization_delete_impact(organization_id: RecordId, engine: Db) -> dict:
    with engine.connect() as conn:
        org = get_organization(conn, organization_id)
        deal_count = conn.execute(
            select(func.count()).select_from(deals).where(deals.c.organization_id == organization_id)
        ).scalar_one()
        return {"name": org["name"], "contacts": org["contact_count"], "deals": deal_count}
