from datetime import date, datetime

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.crm.tables import activities, contacts, deals, organizations
from app.db import insert_row


def test_foreign_keys_are_on(engine):
    with engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar_one() == 1


def insert(engine, table, **values):
    with engine.begin() as conn:
        return insert_row(conn, table, **values)


def deal_values(**overrides):
    return {"name": "D", "stage": "new", "value_cents": 0, "probability": 10, "position": 0, **overrides}


def test_activity_needs_a_contact_or_a_deal(engine):
    with pytest.raises(IntegrityError):
        insert(engine, activities, type="note", description="x", occurred_at=datetime(2026, 1, 1))


@pytest.mark.parametrize(
    "table, values",
    [
        (contacts, {"name": "C", "status": "friend"}),
        (deals, deal_values(stage="maybe")),
        (deals, deal_values(value_cents=-1)),
        (deals, deal_values(probability=101)),
        (deals, deal_values(probability=-1)),
    ],
)
def test_checks_refuse_bad_values(engine, table, values):
    with pytest.raises(IntegrityError):
        insert(engine, table, **values)


def test_activity_type_check(engine):
    contact_id = insert(engine, contacts, name="C", status="lead")
    with pytest.raises(IntegrityError):
        insert(
            engine, activities, type="meeting", contact_id=contact_id, description="x", occurred_at=datetime(2026, 1, 1)
        )


def test_cascades_in_the_database(engine):
    org_id = insert(engine, organizations, name="O")
    contact_id = insert(engine, contacts, name="C", status="lead", organization_id=org_id)
    deal_id = insert(
        engine, deals, **deal_values(organization_id=org_id, contact_id=contact_id, close_date=date(2026, 1, 1))
    )
    insert(
        engine,
        activities,
        type="note",
        contact_id=contact_id,
        deal_id=deal_id,
        description="x",
        occurred_at=datetime(2026, 1, 1),
    )

    with engine.begin() as conn:
        conn.execute(organizations.delete())
        assert conn.execute(contacts.select()).first().organization_id is None
        assert conn.execute(deals.select()).first().organization_id is None
        conn.execute(contacts.delete())
        assert conn.execute(deals.select()).first().contact_id is None
        assert conn.execute(activities.select()).first() is None
