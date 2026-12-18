"""R43: the sample data, seeded with today fixed."""

from datetime import timedelta

import pytest
from sqlalchemy import select

from app import seed as seed_module
from app.crm.tables import activities, contacts, deals, organizations
from app.seed import seed
from tests.conftest import NOW, TODAY


@pytest.fixture
def seeded(engine, client):
    seed(engine, on=TODAY, now=NOW)
    return client


def test_counts_in_range(seeded):
    assert 10 <= len(seeded.get("/api/organizations").json()) <= 15
    assert 35 <= len(seeded.get("/api/contacts").json()) <= 45
    assert 30 <= len(seeded.get("/api/deals").json()) <= 42
    assert 110 <= len(seeded.get("/api/activities").json()) <= 140


def test_variety(seeded):
    orgs = seeded.get("/api/organizations").json()
    assert len({o["industry"] for o in orgs}) >= 6
    people = seeded.get("/api/contacts").json()
    assert {c["status"] for c in people} == {"lead", "qualified", "customer"}
    assert sum(1 for c in people if c["organization_id"] is None) >= 3
    all_deals = seeded.get("/api/deals").json()
    assert {d["stage"] for d in all_deals} == {"new", "qualified", "proposal", "negotiation", "won", "lost"}
    assert {a["type"] for a in seeded.get("/api/activities").json()} == {"note", "call", "email", "stage_change"}


def test_dates(seeded):
    all_deals = seeded.get("/api/deals").json()
    assert sum(d["late"] for d in all_deals) >= 4
    year_ago = (TODAY - timedelta(days=366)).isoformat()
    for d in all_deals:
        if d["stage"] in ("won", "lost"):
            assert year_ago < d["close_date"] <= TODAY.isoformat(), d
    open_ahead = [d for d in all_deals if d["stage"] not in ("won", "lost") and d["close_date"] > TODAY.isoformat()]
    assert len(open_ahead) >= 10
    for a in seeded.get("/api/activities").json():
        assert a["occurred_at"] <= NOW.isoformat(), a


def test_follow_ups(seeded):
    tasks = seeded.get("/api/dashboard").json()["follow_ups"]
    assert len(tasks["overdue"]) >= 5
    next_week = (TODAY + timedelta(days=7)).isoformat()
    assert sum(1 for a in tasks["upcoming"] if a["follow_up_date"] <= next_week) >= 5
    done = [a for a in seeded.get("/api/activities").json() if a["done"]]
    assert len(done) >= 3


def test_stage_entries_match_each_deal(seeded):
    for d in seeded.get("/api/deals").json():
        entries = [a for a in seeded.get(f"/api/activities?deal_id={d['id']}").json() if a["type"] == "stage_change"]
        if d["stage"] == "new":
            assert entries == []
            continue
        assert entries, d["name"]
        assert entries[0]["description"].endswith(f"to {d['stage'].capitalize()}"), (d["name"], entries[0])


def test_positions_have_no_gaps(seeded, api):
    for positions in api.positions().values():
        assert positions == list(range(len(positions)))


def test_reseed_replaces_everything(engine, seeded, api):
    api.org("Mine")
    seed(engine, on=TODAY, now=NOW)
    names = [o["name"] for o in seeded.get("/api/organizations").json()]
    assert "Mine" not in names
    with engine.connect() as conn:
        for table in (organizations, contacts, deals, activities):
            ids = [r.id for r in conn.execute(select(table.c.id))]
            assert min(ids) == 1  # tables were recreated, not added to


def test_a_failed_reseed_keeps_the_old_data(engine, seeded, api, monkeypatch):
    api.org("Mine")
    monkeypatch.setattr(seed_module, "CONTACTS", [*seed_module.CONTACTS[:3], None])
    with pytest.raises(TypeError):
        seed(engine, on=TODAY, now=NOW)
    assert "Mine" in [o["name"] for o in seeded.get("/api/organizations").json()]
    assert len(seeded.get("/api/deals").json()) >= 30
