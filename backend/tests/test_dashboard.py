"""R36 to R41 on a small known data set. Today is 15 June 2026."""

from datetime import date

import pytest
from sqlalchemy import update

from app.crm.dashboard import last_12_months
from app.crm.tables import activities


@pytest.fixture
def data(api, client, engine):
    ada = api.contact("Ada")
    api.deal("New A", stage="new", value_cents=1000_00)  # 10% -> 100
    api.deal("Qual A", stage="qualified", value_cents=2000_00)  # 20% -> 400
    api.deal("Prop A", stage="proposal", value_cents=3000_00)  # 40% -> 1200
    api.deal("Prop B", stage="proposal", value_cents=1000_00, probability=55)  # -> 550
    api.deal("Neg A", stage="negotiation", value_cents=4000_00)  # 70% -> 2800
    api.deal("Won this month", stage="won", value_cents=500_00, close_date="2026-06-02")
    api.deal("Won this month 2", stage="won", value_cents=250_00, close_date="2026-06-15")
    api.deal("Won March", stage="won", value_cents=700_00, close_date="2026-03-31")
    api.deal("Won last July", stage="won", value_cents=300_00, close_date="2025-07-01")
    api.deal("Won too old", stage="won", value_cents=9000_00, close_date="2025-06-30")
    api.deal("Lost", stage="lost", value_cents=8000_00, close_date="2026-05-01")

    api.activity("Overdue old", contact_id=ada["id"], follow_up_date="2026-06-01", occurred_at="2026-05-20T09:00:00")
    api.activity("Overdue new", contact_id=ada["id"], follow_up_date="2026-06-14", occurred_at="2026-05-21T09:00:00")
    api.activity("Due today", contact_id=ada["id"], follow_up_date="2026-06-15", occurred_at="2026-05-22T09:00:00")
    api.activity("Due later", contact_id=ada["id"], follow_up_date="2026-07-01", occurred_at="2026-05-23T09:00:00")
    api.activity("Due soon", contact_id=ada["id"], follow_up_date="2026-06-16", occurred_at="2026-05-24T09:00:00")
    done = api.activity("Done", contact_id=ada["id"], follow_up_date="2026-06-01", occurred_at="2026-05-25T09:00:00")
    client.patch(f"/api/activities/{done['id']}/done", json={"done": True})
    api.activity("No follow-up", contact_id=ada["id"], occurred_at="2026-06-15T08:00:00")
    return client.get("/api/dashboard").json()


def test_headline(data):
    assert data["headline"] == {
        "open_value_cents": 11000_00,
        "open_expected_cents": 100_00 + 400_00 + 1200_00 + 550_00 + 2800_00,
        "open_count": 5,
        "won_this_month_cents": 750_00,
        "won_this_month_count": 2,
        "overdue_count": 2,
        "won_12_months_cents": 750_00 + 700_00 + 300_00,
    }


def test_months(data):
    months = data["months"]
    assert [m["month"] for m in months] == [
        "2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12",
        "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06",
    ]  # fmt: skip
    by_month = {m["month"]: (m["won_cents"], m["won_count"]) for m in months}
    assert by_month["2026-06"] == (750_00, 2)
    assert by_month["2026-03"] == (700_00, 1)
    assert by_month["2025-07"] == (300_00, 1)
    assert by_month["2026-05"] == (0, 0)  # the Lost deal doesn't count


def test_months_across_new_year():
    assert last_12_months(date(2026, 1, 10))[0] == (2025, 2)
    assert last_12_months(date(2026, 1, 10))[-1] == (2026, 1)


def test_pipeline_by_stage(data):
    assert data["pipeline"] == [
        {"stage": "new", "count": 1, "value_cents": 1000_00, "expected_cents": 100_00},
        {"stage": "qualified", "count": 1, "value_cents": 2000_00, "expected_cents": 400_00},
        {"stage": "proposal", "count": 2, "value_cents": 4000_00, "expected_cents": 1750_00},
        {"stage": "negotiation", "count": 1, "value_cents": 4000_00, "expected_cents": 2800_00},
    ]


def test_funnel(data):
    won = 500_00 + 250_00 + 700_00 + 300_00 + 9000_00
    funnel = {f["stage"]: (f["count"], f["value_cents"]) for f in data["funnel"]}
    assert list(funnel) == ["new", "qualified", "proposal", "negotiation", "won"]
    assert funnel["won"] == (5, won)
    assert funnel["negotiation"] == (6, won + 4000_00)
    assert funnel["proposal"] == (8, won + 4000_00 + 4000_00)
    assert funnel["qualified"] == (9, won + 4000_00 + 4000_00 + 2000_00)
    assert funnel["new"] == (10, won + 11000_00)  # Lost left out


def test_recent_activity(api, client, data):
    recent = data["recent"]
    assert len(recent) == 7
    assert recent[0]["description"] == "No follow-up"

    deal = api.deal("Moving")
    for i in range(6):
        api.activity(f"Extra {i}", deal_id=deal["id"], occurred_at=f"2026-06-0{i + 1}T09:00:00")
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified", "position": 0})
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 10
    assert recent[0]["type"] == "stage_change"  # dated now, so newest
    assert recent[0]["deal_name"] == "Moving"


def test_follow_ups(data):
    assert [a["description"] for a in data["follow_ups"]["overdue"]] == ["Overdue old", "Overdue new"]
    assert [a["description"] for a in data["follow_ups"]["upcoming"]] == ["Due today", "Due soon", "Due later"]


def test_stage_changes_never_count_as_follow_ups(api, client, engine):
    deal = api.deal()
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified", "position": 0})
    with engine.begin() as conn:
        # Even with a date set by mistake, a stage change is never a follow-up.
        conn.execute(update(activities).values(follow_up_date=date(2026, 1, 1)))
    body = client.get("/api/dashboard").json()
    assert body["follow_ups"] == {"overdue": [], "upcoming": []}
    assert body["headline"]["overdue_count"] == 0


def test_empty_database(client):
    body = client.get("/api/dashboard").json()
    assert body["headline"]["open_value_cents"] == 0
    assert all(m["won_count"] == 0 for m in body["months"])
    assert body["recent"] == []
