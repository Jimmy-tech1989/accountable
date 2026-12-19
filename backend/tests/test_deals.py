from datetime import date, datetime

import pytest

from app.crm.deals import close_date_for_change, expected_cents, is_late, place, probability_for
from tests.conftest import NOW, TODAY


def update(client, deal, **changes):
    body = {k: deal[k] for k in ("name", "organization_id", "contact_id", "stage", "value_cents", "close_date")}
    body["version"] = client.get(f"/api/deals/{deal['id']}").json()["version"]
    body.update(changes)
    response = client.put(f"/api/deals/{deal['id']}", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def stage_entries(client, deal_id):
    return [a for a in client.get(f"/api/activities?deal_id={deal_id}").json() if a["type"] == "stage_change"]


@pytest.mark.parametrize(
    "stage, usual", [("new", 10), ("qualified", 20), ("proposal", 40), ("negotiation", 70), ("won", 100), ("lost", 0)]
)
def test_new_deal_takes_usual_probability(api, stage, usual):
    assert api.deal(stage=stage)["probability"] == usual


def test_new_deal_keeps_a_given_probability(api):
    assert api.deal(stage="new", probability=35)["probability"] == 35


def test_stage_change_sets_new_stages_probability(api, client):
    deal = api.deal(stage="new", probability=35)
    assert update(client, deal, stage="proposal")["probability"] == 40


def test_probability_given_with_stage_change_wins(api, client):
    deal = api.deal(stage="new")
    assert update(client, deal, stage="proposal", probability=55)["probability"] == 55


def test_probability_kept_when_stage_stays(api, client):
    deal = api.deal(stage="new", probability=35)
    assert update(client, deal, name="Renamed")["probability"] == 35
    assert update(client, deal, probability=60)["probability"] == 60


def test_stage_change_writes_one_entry_dated_now(api, client):
    deal = api.deal(stage="proposal")
    update(client, deal, stage="negotiation")
    entries = stage_entries(client, deal["id"])
    assert [e["description"] for e in entries] == ["Moved from Proposal to Negotiation"]
    assert datetime.fromisoformat(entries[0]["occurred_at"]) == NOW
    assert entries[0]["contact_id"] is None


def test_no_entry_when_stage_stays(api, client):
    deal = api.deal(stage="proposal")
    update(client, deal, name="Renamed", value_cents=5)
    assert stage_entries(client, deal["id"]) == []


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_won_and_lost_set_close_date_and_leave_contact_alone(api, client, stage):
    contact = api.contact("Ada", status="qualified")
    deal = api.deal(stage="negotiation", contact_id=contact["id"], close_date="2026-09-01")
    changed = update(client, deal, stage=stage)
    assert changed["close_date"] == TODAY.isoformat()
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "qualified"


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_won_and_lost_with_the_close_date_cleared_get_today(api, client, stage):
    deal = api.deal(stage="negotiation", close_date="2026-09-01")
    assert update(client, deal, stage=stage, close_date=None)["close_date"] == TODAY.isoformat()


def test_close_date_can_be_edited_after_won(api, client):
    deal = update(client, api.deal(stage="negotiation"), stage="won")
    assert update(client, deal, close_date="2026-06-01")["close_date"] == "2026-06-01"


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_clearing_the_close_date_of_a_closed_deal_keeps_it(api, client, stage):
    deal = api.deal(stage=stage, close_date="2026-03-10")
    assert update(client, deal, close_date=None)["close_date"] == "2026-03-10"


def test_clearing_the_close_date_of_an_open_deal_empties_it(api, client):
    deal = api.deal(stage="proposal", close_date="2026-09-01")
    assert update(client, deal, close_date=None)["close_date"] is None


def test_late_flag(api, client):
    api.deal("Late", stage="proposal", close_date="2026-06-14")
    api.deal("Due today", stage="proposal", close_date="2026-06-15")
    api.deal("No date", stage="proposal")
    api.deal("Won past", stage="won", close_date="2026-01-01")
    api.deal("Lost past", stage="lost", close_date="2026-01-01")
    late = {d["name"]: d["late"] for d in client.get("/api/deals").json()}
    assert late == {"Late": True, "Due today": False, "No date": False, "Won past": False, "Lost past": False}


def test_stage_change_from_form_goes_to_top_of_new_column(api, client):
    api.deal("B1", stage="proposal")
    api.deal("B2", stage="proposal")
    a1 = api.deal("A1", stage="new")
    api.deal("A2", stage="new")
    update(client, a1, stage="proposal")
    board = api.board()
    assert board["proposal"] == ["A1", "B2", "B1"]
    assert board["new"] == ["A2"]
    assert api.positions() == {"new": [0], "proposal": [0, 1, 2]}


def test_new_deal_starts_at_top(api):
    api.deal("First")
    api.deal("Second")
    assert api.board()["new"] == ["Second", "First"]


def test_get_has_timeline_and_expected_revenue(api, client):
    deal = api.deal(stage="proposal", value_cents=1000_00)
    update(client, deal, stage="negotiation")
    body = client.get(f"/api/deals/{deal['id']}").json()
    assert body["expected_cents"] == 700_00
    assert body["timeline"][0]["description"] == "Moved from Proposal to Negotiation"


# The rules as plain functions


def test_rule_functions():
    assert expected_cents(48_500_00, 40) == 19_400_00
    assert expected_cents(1, 50) == 1  # half a cent rounds up
    assert expected_cents(1, 49) == 0
    assert probability_for("negotiation", None) == 70
    assert probability_for("negotiation", 5) == 5
    assert is_late("new", date(2026, 6, 14), TODAY)
    assert not is_late("won", date(2026, 6, 14), TODAY)
    assert close_date_for_change("won", date(2026, 9, 1), date(2026, 9, 1), TODAY) == TODAY
    assert close_date_for_change("won", date(2026, 9, 1), date(2026, 5, 1), TODAY) == date(2026, 5, 1)
    assert close_date_for_change("proposal", date(2026, 9, 1), date(2026, 9, 1), TODAY) == date(2026, 9, 1)
    assert place([1, 2, 3], 9, 1) == [1, 9, 2, 3]
    assert place([1, 2, 3], 1, 2) == [2, 3, 1]
    assert place([1, 2, 3], 9, 99) == [1, 2, 3, 9]
