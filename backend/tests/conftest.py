"""Each test gets a fresh temporary database and a fixed "today"."""

from datetime import date, datetime

import pytest
from fastapi.testclient import TestClient

from app.db import get_engine, make_engine, metadata, now, today
from app.main import app

TODAY = date(2026, 6, 15)
NOW = datetime(2026, 6, 15, 10, 30)


@pytest.fixture
def engine(tmp_path):
    engine = make_engine(tmp_path / "test.db")
    metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def client(engine):
    app.dependency_overrides[get_engine] = lambda: engine
    app.dependency_overrides[today] = lambda: TODAY
    app.dependency_overrides[now] = lambda: NOW
    # No `with`, so the startup that seeds the real database doesn't run.
    yield TestClient(app, raise_server_exceptions=False)
    app.dependency_overrides.clear()


class Api:
    """Small helpers that create records and fail loudly if the API refuses."""

    def __init__(self, client: TestClient):
        self.client = client

    def _post(self, path: str, body: dict) -> dict:
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def org(self, name="Northwind Ltd", **fields) -> dict:
        return self._post("/api/organizations", {"name": name, **fields})

    def contact(self, name="Ada Lane", **fields) -> dict:
        return self._post("/api/contacts", {"name": name, **fields})

    def deal(self, name="Deal", stage="new", value_cents=100_00, **fields) -> dict:
        return self._post("/api/deals", {"name": name, "stage": stage, "value_cents": value_cents, **fields})

    def activity(self, description="Call", type="call", occurred_at="2026-06-10T09:00:00", **fields) -> dict:
        return self._post(
            "/api/activities", {"type": type, "description": description, "occurred_at": occurred_at, **fields}
        )

    def board(self) -> dict[str, list[str]]:
        """Deal names per stage, in board order."""
        columns: dict[str, list[str]] = {}
        for d in sorted(self.client.get("/api/deals").json(), key=lambda d: (d["stage"], d["position"])):
            columns.setdefault(d["stage"], []).append(d["name"])
        return columns

    def positions(self) -> dict[str, list[int]]:
        columns: dict[str, list[int]] = {}
        for d in self.client.get("/api/deals").json():
            columns.setdefault(d["stage"], []).append(d["position"])
        return {k: sorted(v) for k, v in columns.items()}


@pytest.fixture
def api(client) -> Api:
    return Api(client)
