"""R3: a missing database is created and seeded at startup; an existing one is left alone."""

import pytest
from fastapi.testclient import TestClient

from app import db, seed
from app.main import app


@pytest.fixture
def db_file(tmp_path, monkeypatch):
    path = tmp_path / "folder" / "accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    db.reset_engine()
    yield path
    db.reset_engine()


def test_missing_database_is_created_and_seeded(db_file):
    assert not db_file.exists()
    with TestClient(app) as client:
        assert len(client.get("/api/organizations").json()) > 0
    assert db_file.exists()


def test_existing_database_is_left_alone(db_file):
    with TestClient(app) as client:
        org = client.post("/api/organizations", json={"name": "Kept after restart"}).json()
        client.delete("/api/organizations/1")
        before = len(client.get("/api/organizations").json())
    db.reset_engine()
    with TestClient(app) as client:
        names = [o["name"] for o in client.get("/api/organizations").json()]
        assert org["name"] in names
        assert len(names) == before


def test_a_failed_first_start_is_seeded_by_the_next_one(db_file, monkeypatch):
    with monkeypatch.context() as patch:
        patch.setattr(seed, "CONTACTS", [*seed.CONTACTS[:3], None])
        with pytest.raises(TypeError), TestClient(app):
            pass
    db.reset_engine()
    with TestClient(app) as client:
        assert len(client.get("/api/contacts").json()) == len(seed.CONTACTS)


def test_emptied_database_is_not_seeded_again(db_file):
    with TestClient(app) as client:
        for org in client.get("/api/organizations").json():
            client.delete(f"/api/organizations/{org['id']}")
    db.reset_engine()
    with TestClient(app) as client:
        assert client.get("/api/organizations").json() == []


def test_relative_path_is_taken_from_repo_root(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", "data/somewhere.db")
    assert db.db_path() == db.ROOT / "data" / "somewhere.db"
    monkeypatch.delenv("ACCOUNTABLE_DB")
    assert db.db_path() == db.ROOT / "data" / "accountable.db"
