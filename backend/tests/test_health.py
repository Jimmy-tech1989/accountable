"""R55: the health check needs no sign-in and no database."""

from fastapi.testclient import TestClient

from app.db import get_engine
from app.main import app


def test_health_needs_no_sign_in():
    assert TestClient(app).get("/health").json() == {"ok": True}


def test_health_does_not_use_the_database(monkeypatch):
    def unreachable():
        raise AssertionError("The health check asked for the database")

    monkeypatch.setitem(app.dependency_overrides, get_engine, unreachable)
    assert TestClient(app).get("/health").status_code == 200
