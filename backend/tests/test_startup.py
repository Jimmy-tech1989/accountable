"""R3: a new database is migrated and seeded at startup; an existing one keeps its data."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app import db, seed
from app.crm.tables import contacts, organizations
from app.db import get_engine
from app.main import app
from tests.conftest import signed_in_headers


def start_and_stop():
    """Starts the app as the server does, on the test's own file."""
    with TestClient(app):
        pass
    db.reset_engine()


def names(table) -> list[str]:
    with get_engine().connect() as conn:
        return list(conn.execute(select(table.c.name)).scalars())


def test_missing_database_is_created_and_seeded(tmp_path, monkeypatch):
    db_file = tmp_path / "folder" / "accountable.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    start_and_stop()
    assert db_file.exists()
    assert len(names(organizations)) == len(seed.ORGANIZATIONS)


def test_existing_database_keeps_its_data():
    start_and_stop()
    with get_engine().begin() as conn:
        conn.execute(delete(organizations).where(organizations.c.id == 1))
        conn.execute(organizations.update().where(organizations.c.id == 2).values(name="Kept after restart"))
    before = names(organizations)
    start_and_stop()
    assert "Kept after restart" in before
    assert names(organizations) == before


def test_a_failed_first_start_is_seeded_by_the_next_one(monkeypatch):
    with monkeypatch.context() as patch:
        patch.setattr(seed, "CONTACTS", [*seed.CONTACTS[:3], None])
        with pytest.raises(TypeError):
            start_and_stop()
    db.reset_engine()
    start_and_stop()
    assert len(names(contacts)) == len(seed.CONTACTS)


def test_emptied_database_is_not_seeded_again():
    start_and_stop()
    with get_engine().begin() as conn:
        conn.execute(delete(organizations))
    start_and_stop()
    assert names(organizations) == []


def test_a_signed_in_person_uses_the_started_app():
    with TestClient(app, headers=signed_in_headers()) as client:
        assert len(client.get("/api/organizations").json()) == len(seed.ORGANIZATIONS)
