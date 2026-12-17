"""R3: a missing database is created and seeded at startup; an existing one is left alone."""

import pytest
from fastapi.testclient import TestClient

from app import db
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


def test_relative_path_is_taken_from_repo_root(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", "data/somewhere.db")
    assert db.db_path() == db.ROOT / "data" / "somewhere.db"
    monkeypatch.delenv("ACCOUNTABLE_DB")
    assert db.db_path() == db.ROOT / "data" / "accountable.db"
