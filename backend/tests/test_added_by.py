"""R57: who added each record, who last changed it, and what counts as a change."""

from datetime import datetime, timedelta

import pytest

from app.db import now
from app.main import app
from tests.conftest import NOW, Api

SOFIA = "sofia.reyes@example.com"
LATER = NOW + timedelta(hours=2)


@pytest.fixture
def sofia(sign_in):
    return sign_in(SOFIA)


@pytest.fixture
def later(client):
    """Call it to move the clock on, so a change has another time than the record's first one."""
    return lambda: app.dependency_overrides.update({now: lambda: LATER})


def history(row: dict) -> tuple:
    """Who added and last changed it, with the version."""
    return row["created_by_name"], row["updated_by_name"], row["version"]


def times(row: dict) -> tuple[datetime, datetime]:
    return datetime.fromisoformat(row["created_at"]), datetime.fromisoformat(row["updated_at"])


def make_one_of_each(api) -> dict[str, dict]:
    contact = api.contact()
    return {
        "organizations": api.org(),
        "contacts": contact,
        "deals": api.deal(),
        "activities": api.activity(contact_id=contact["id"]),
    }


def listed(client, kind: str, record_id: int) -> dict:
    return next(row for row in client.get(f"/api/{kind}").json() if row["id"] == record_id)


KINDS = ["organizations", "contacts", "deals", "activities"]


@pytest.mark.parametrize("kind", KINDS)
def test_a_new_record_names_who_added_it(api, client, kind):
    made = make_one_of_each(api)[kind]
    assert history(made) == ("Ed Donner", "Ed Donner", 1)
    assert times(made) == (NOW, NOW)
    assert "created_by" not in made and "updated_by" not in made
    assert listed(client, kind, made["id"]) == made


@pytest.mark.parametrize("kind", KINDS)
def test_an_edit_names_who_changed_it_and_keeps_who_added_it(api, client, sofia, later, kind):
    made = make_one_of_each(api)[kind]
    later()
    response = sofia.put(f"/api/{kind}/{made['id']}", json=made)
    assert response.status_code == 200, response.text
    assert history(response.json()) == ("Ed Donner", "Sofia Reyes", 2)
    assert times(response.json()) == (NOW, LATER)
    assert listed(client, kind, made["id"]) == response.json()


def test_the_person_comes_from_the_sign_in_and_not_the_request(api, client):
    org = api.org(created_by="someone", updated_by="someone", created_by_name="Someone Else", version=7)
    assert history(org) == ("Ed Donner", "Ed Donner", 1)


def test_done_counts_as_a_change(api, sofia, later):
    entry = api.activity(contact_id=api.contact()["id"], follow_up_date="2026-06-20")
    later()
    path = f"/api/activities/{entry['id']}/done"
    ticked = sofia.patch(path, json={"done": True}).json()
    assert history(ticked) == ("Ed Donner", "Sofia Reyes", 2)
    assert times(ticked) == (NOW, LATER)
    assert sofia.patch(path, json={"done": False}).json()["version"] == 3


@pytest.mark.parametrize("stage", ["new", "proposal"])
def test_only_the_dragged_deal_counts_as_changed(api, client, sofia, later, stage):
    api.deal("Below")
    dragged = api.deal("Dragged")
    api.deal("Above")
    api.deal("Elsewhere", stage="proposal")
    before = {d["name"]: d for d in client.get("/api/deals").json()}
    later()
    response = sofia.post(f"/api/deals/{dragged['id']}/move", json={"stage": stage, "position": 0})
    after = {d["name"]: d for d in response.json()}

    moved = after.pop("Dragged")
    assert history(moved) == ("Ed Donner", "Sofia Reyes", 2)
    assert times(moved) == (NOW, LATER)
    assert {d["position"] for d in after.values()} != {before[name]["position"] for name in after}
    for name, deal in after.items():
        assert history(deal) == history(before[name])
        assert times(deal) == times(before[name])


def test_neighbors_of_an_added_edited_or_deleted_deal_do_not_change(api, client):
    neighbor = api.deal("Neighbor")
    other = api.deal("Other")
    client.put(f"/api/deals/{other['id']}", json={**other, "stage": "proposal"})
    client.delete(f"/api/deals/{api.deal('Short-lived')['id']}")
    assert client.get(f"/api/deals/{neighbor['id']}").json()["version"] == 1


def test_a_stage_change_is_added_by_whoever_moved_the_deal(api, client, sofia):
    deal = api.deal()
    moved = sofia.post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified", "position": 0}).json()[0]
    sofia.put(f"/api/deals/{deal['id']}", json={**moved, "stage": "proposal"})
    entries = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    assert [history(e) for e in entries] == [("Sofia Reyes", "Sofia Reyes", 1)] * 2


def test_records_linked_to_a_deleted_one_do_not_change(api, client, sofia):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(organization_id=org["id"], contact_id=contact["id"])
    entry = api.activity(deal_id=deal["id"])

    sofia.delete(f"/api/organizations/{org['id']}")
    kept_contact = listed(client, "contacts", contact["id"])
    assert kept_contact["organization_id"] is None
    assert history(kept_contact) == ("Ed Donner", "Ed Donner", 1)

    sofia.delete(f"/api/contacts/{contact['id']}")
    kept_deal = listed(client, "deals", deal["id"])
    assert kept_deal["contact_id"] is None
    assert history(kept_deal) == ("Ed Donner", "Ed Donner", 1)
    assert listed(client, "activities", entry["id"])["version"] == 1


def test_names_show_on_record_pages_and_the_dashboard(api, client, sofia):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    hers = Api(sofia)
    hers.deal(organization_id=org["id"], contact_id=contact["id"])
    hers.activity(contact_id=contact["id"], follow_up_date="2026-06-20")

    page = client.get(f"/api/organizations/{org['id']}").json()
    assert page["created_by_name"] == "Ed Donner"
    assert page["contacts"][0]["created_by_name"] == "Ed Donner"
    assert page["deals"][0]["created_by_name"] == "Sofia Reyes"
    assert page["timeline"][0]["created_by_name"] == "Sofia Reyes"
    assert client.get(f"/api/contacts/{contact['id']}").json()["timeline"][0]["created_by_name"] == "Sofia Reyes"

    dashboard = client.get("/api/dashboard").json()
    assert dashboard["recent"][0]["created_by_name"] == "Sofia Reyes"
    assert dashboard["follow_ups"]["upcoming"][0]["created_by_name"] == "Sofia Reyes"
