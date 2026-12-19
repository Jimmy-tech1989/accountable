from datetime import UTC, date, datetime, timedelta, timezone
from unittest.mock import Mock

import pytest
from sqlalchemy import QueuePool, event, make_url, select, text
from sqlalchemy.exc import IntegrityError, StatementError

from app.crm.tables import activities, added, contacts, deals, organizations
from app.db import insert_row, lock_out_other_writers, make_engine
from app.people import Person, remember
from tests.conftest import ED, NOW, person_id


@pytest.fixture(autouse=True)
def ed(engine):
    remember(engine, Person(id=person_id(ED), email=ED))


def insert(engine, table, **values):
    with engine.begin() as conn:
        return insert_row(conn, table, **{**added(person_id(ED), NOW), **values})


def deal_values(**overrides):
    return {"name": "D", "stage": "new", "value_cents": 0, "probability": 10, "position": 0, **overrides}


def test_foreign_keys_are_on(engine):
    with engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar_one() == 1


def test_activity_needs_a_contact_or_a_deal(engine):
    with pytest.raises(IntegrityError):
        insert(engine, activities, type="note", description="x", occurred_at=NOW)


@pytest.mark.parametrize(
    "table, values",
    [
        (contacts, {"name": "C", "status": "friend"}),
        (deals, deal_values(stage="maybe")),
        (deals, deal_values(value_cents=-1)),
        (deals, deal_values(probability=101)),
        (deals, deal_values(probability=-1)),
        (organizations, {"name": "O", "created_by": None}),
        (organizations, {"name": "O", "updated_by": None}),
        (organizations, {"name": "O", "created_by": "nobody"}),
    ],
)
def test_checks_refuse_bad_values(engine, table, values):
    with pytest.raises(IntegrityError):
        insert(engine, table, **values)


def test_activity_type_check(engine):
    contact_id = insert(engine, contacts, name="C", status="lead")
    with pytest.raises(IntegrityError):
        insert(engine, activities, type="meeting", contact_id=contact_id, description="x", occurred_at=NOW)


def test_cascades_in_the_database(engine):
    org_id = insert(engine, organizations, name="O")
    contact_id = insert(engine, contacts, name="C", status="lead", organization_id=org_id)
    deal_id = insert(
        engine, deals, **deal_values(organization_id=org_id, contact_id=contact_id, close_date=date(2026, 1, 1))
    )
    insert(engine, activities, type="note", contact_id=contact_id, deal_id=deal_id, description="x", occurred_at=NOW)

    with engine.begin() as conn:
        conn.execute(organizations.delete())
        assert conn.execute(contacts.select()).first().organization_id is None
        assert conn.execute(deals.select()).first().organization_id is None
        conn.execute(contacts.delete())
        assert conn.execute(deals.select()).first().contact_id is None
        assert conn.execute(activities.select()).first() is None


def test_times_are_stored_and_read_in_utc(engine):
    in_tokyo = datetime(2026, 3, 1, 8, 0, tzinfo=timezone(timedelta(hours=9)))
    insert(engine, organizations, name="O", created_at=in_tokyo)
    with engine.connect() as conn:
        assert conn.execute(text("SELECT created_at FROM organizations")).scalar_one().startswith("2026-02-28 23:00")
        stored = conn.execute(select(organizations.c.created_at)).scalar_one()
    assert stored == datetime(2026, 2, 28, 23, 0, tzinfo=UTC)
    assert stored.utcoffset() == timedelta(0)


def test_a_time_without_an_offset_is_not_stored(engine):
    with pytest.raises(StatementError, match="needs an offset"):
        insert(engine, organizations, name="O", created_at=datetime(2026, 1, 1))


def test_an_update_does_not_count_as_a_change_by_itself(engine):
    insert(engine, organizations, name="O")
    with engine.begin() as conn:
        conn.execute(organizations.update().values(notes="Renumbered"))
        row = conn.execute(organizations.select()).first()
    assert (row.version, row.updated_at) == (1, NOW)


def test_postgres_keeps_few_connections_and_writers_take_turns():
    """There's no Postgres here, so this checks what would be sent to one."""
    engine = make_engine(make_url("postgresql+psycopg://someone:secret@localhost/accountable"))
    assert isinstance(engine.pool, QueuePool)
    assert engine.pool.size() == 5
    assert event.contains(engine, "begin", lock_out_other_writers)

    writer = Mock(**{"get_execution_options.return_value": {"writes": True}})
    lock_out_other_writers(writer)
    assert "pg_advisory_xact_lock" in writer.exec_driver_sql.call_args.args[0]

    reader = Mock(**{"get_execution_options.return_value": {}})
    lock_out_other_writers(reader)
    reader.exec_driver_sql.assert_not_called()
