"""R17 to R20: delete-impact counts and what happens to linked records."""

import pytest


@pytest.fixture
def world(api, client):
    org = api.org("Northwind Ltd")
    ada = api.contact("Ada", organization_id=org["id"])
    bo = api.contact("Bo", organization_id=org["id"])
    deal = api.deal("Big deal", stage="new", organization_id=org["id"], contact_id=ada["id"])
    other = api.deal("Other deal", organization_id=org["id"])
    api.activity("Ada only", contact_id=ada["id"])
    api.activity("Ada and deal", contact_id=ada["id"], deal_id=deal["id"])
    api.activity("Deal only", deal_id=deal["id"])
    api.activity("Bo only", contact_id=bo["id"])
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified", "position": 0})
    return {"org": org, "ada": ada, "bo": bo, "deal": deal, "other": other}


def descriptions(client):
    return sorted(a["description"] for a in client.get("/api/activities").json())


def test_impact_counts(client, world):
    org = client.get(f"/api/organizations/{world['org']['id']}/delete-impact").json()
    assert org == {"name": "Northwind Ltd", "contacts": 2, "deals": 2}
    ada = client.get(f"/api/contacts/{world['ada']['id']}/delete-impact").json()
    assert ada == {"name": "Ada", "activities": 2, "deals": 1}
    deal = client.get(f"/api/deals/{world['deal']['id']}/delete-impact").json()
    assert deal == {"name": "Big deal", "activities": 3}  # two entries and the stage change
    assert client.get("/api/deals/99/delete-impact").status_code == 404


def test_delete_organization_keeps_contacts_and_deals(client, world):
    assert client.delete(f"/api/organizations/{world['org']['id']}").status_code == 204
    contacts = client.get("/api/contacts").json()
    deals = client.get("/api/deals").json()
    assert len(contacts) == 2 and all(c["organization_id"] is None for c in contacts)
    assert len(deals) == 2 and all(d["organization_id"] is None for d in deals)
    assert len(client.get("/api/activities").json()) == 5


def test_delete_contact_deletes_activities_and_clears_main_contact(client, world):
    assert client.delete(f"/api/contacts/{world['ada']['id']}").status_code == 204
    assert descriptions(client) == ["Bo only", "Deal only", "Moved from New to Qualified"]
    deal = client.get(f"/api/deals/{world['deal']['id']}").json()
    assert deal["contact_id"] is None


def test_delete_deal_deletes_its_activities(client, world):
    assert client.delete(f"/api/deals/{world['deal']['id']}").status_code == 204
    assert descriptions(client) == ["Ada only", "Bo only"]
    assert [c["name"] for c in client.get("/api/contacts").json()] == ["Ada", "Bo"]
    assert client.get(f"/api/deals/{world['deal']['id']}").status_code == 404
