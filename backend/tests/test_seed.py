"""R4, R43: the sample data, seeded with the time fixed, and the seed command."""

import io
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select

from app import seed as seed_module
from app.crm.tables import activities, contacts, deals, organizations
from app.db import get_engine
from app.people import people
from app.seed import seed
from tests.conftest import NOW, TODAY


@pytest.fixture
def seeded(engine, client):
    seed(engine, now=NOW)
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
        assert datetime.fromisoformat(a["occurred_at"]) <= NOW, a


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
    seed(engine, now=NOW)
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
        seed(engine, now=NOW)
    assert "Mine" in [o["name"] for o in seeded.get("/api/organizations").json()]
    assert len(seeded.get("/api/deals").json()) >= 30


def test_records_are_spread_across_the_teammates(engine):
    seed(engine, now=NOW)
    with engine.connect() as conn:
        emails = list(conn.execute(select(people.c.email)).scalars())
        for table in (organizations, contacts, deals, activities):
            rows = conn.execute(select(table)).all()
            by_person = [
                sum(row.created_by == id for row in rows) for id in conn.execute(select(people.c.id)).scalars()
            ]
            assert len(by_person) == 3
            assert min(by_person) >= len(rows) // 5, table.name
            assert all(row.updated_by == row.created_by for row in rows)
            assert max(row.updated_at for row in rows) <= NOW
    assert all(email.endswith("@example.com") for email in emails)


def test_only_deals_that_moved_count_as_changed(engine):
    """R57: a deal was last changed by its latest stage change."""
    seed(engine, now=NOW)
    with engine.connect() as conn:
        moves: dict[int, list[datetime]] = {}
        for entry in conn.execute(select(activities).where(activities.c.type == "stage_change")):
            moves.setdefault(entry.deal_id, []).append(entry.occurred_at)
        for deal in conn.execute(select(deals)):
            its_moves = moves.get(deal.id, [])
            assert deal.updated_at == max(its_moves, default=deal.created_at), deal.name
            assert deal.version == 1 + len(its_moves), deal.name
        for table in (organizations, contacts, activities):
            rows = conn.execute(select(table)).all()
            assert all((row.updated_at, row.version) == (row.created_at, 1) for row in rows), table.name


def test_today_is_by_the_clock_of_the_computer_running_it(engine):
    """Half past midnight on the 16th in Tokyo is still the 15th in UTC."""
    in_tokyo = datetime(2026, 6, 16, 0, 30, tzinfo=timezone(timedelta(hours=9)))
    seed(engine, now=in_tokyo)
    with engine.connect() as conn:
        ahead = conn.execute(select(deals.c.close_date).where(deals.c.name == "Branch kiosks")).scalar_one()
        assert ahead == in_tokyo.date() + timedelta(days=6)
        assert max(conn.execute(select(activities.c.occurred_at)).scalars()) <= in_tokyo


# The command

PASSWORD = "sw0rdfish"


@pytest.fixture
def elsewhere(monkeypatch):
    """The command pointed at a Postgres database, with the wiping itself replaced by a note that it happened."""
    monkeypatch.setenv("DATABASE_URL", f"postgresql://someone:{PASSWORD}@db.example.com:5432/accountable")
    wiped = []
    monkeypatch.setattr(seed_module, "seed", lambda engine: wiped.append(engine.url))
    return wiped


def test_the_command_reseeds_a_sqlite_file_without_asking(monkeypatch, capsys):
    monkeypatch.setattr("sys.stdin", io.StringIO(""))
    seed_module.main()
    assert "test.db" in capsys.readouterr().out
    with get_engine().connect() as conn:
        assert len(conn.execute(select(deals)).all()) >= 30


def test_another_database_is_wiped_after_wipe(elsewhere, monkeypatch, capsys):
    monkeypatch.setattr("sys.stdin", io.StringIO("wipe\n"))
    seed_module.main()
    assert [url.host for url in elsewhere] == ["db.example.com"]
    printed = capsys.readouterr().out
    assert "accountable on db.example.com" in printed
    assert PASSWORD not in printed


@pytest.mark.parametrize("typed", ["", "\n", "yes\n", "Wipe\n", "wipe it\n", " wipe\n"])
def test_another_database_is_left_alone_after_anything_else(elsewhere, monkeypatch, capsys, typed):
    monkeypatch.setattr("sys.stdin", io.StringIO(typed))
    with pytest.raises(SystemExit) as stopped:
        seed_module.main()
    assert "Nothing was changed" in str(stopped.value)
    assert elsewhere == []
    assert PASSWORD not in capsys.readouterr().out


def test_the_command_names_a_missing_setting(monkeypatch):
    monkeypatch.delenv("DATABASE_URL")
    with pytest.raises(SystemExit, match="DATABASE_URL"):
        seed_module.main()
