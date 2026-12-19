def test_create(api):
    org = api.org("Northwind Ltd", website="northwind.com", industry="Retail", notes="Big")
    assert org["name"] == "Northwind Ltd"
    assert org["website"] == "northwind.com"
    assert org["contact_count"] == 0


def test_list_counts_and_open_value(api, client):
    org = api.org("Northwind Ltd")
    api.org("Empty Co")
    api.contact("A", organization_id=org["id"])
    api.contact("B", organization_id=org["id"])
    api.deal("Open 1", stage="new", value_cents=1000_00, organization_id=org["id"])
    api.deal("Open 2", stage="negotiation", value_cents=500_00, organization_id=org["id"])
    api.deal("Won", stage="won", value_cents=9999_00, organization_id=org["id"])
    api.deal("Lost", stage="lost", value_cents=8888_00, organization_id=org["id"])

    rows = {o["name"]: o for o in client.get("/api/organizations").json()}
    assert rows["Northwind Ltd"]["contact_count"] == 2
    assert rows["Northwind Ltd"]["open_deal_count"] == 2
    assert rows["Northwind Ltd"]["open_value_cents"] == 1500_00
    assert rows["Empty Co"]["contact_count"] == 0
    assert rows["Empty Co"]["open_value_cents"] == 0


def test_get_with_contacts_deals_and_combined_timeline(api, client):
    org = api.org()
    contact = api.contact("Ada", organization_id=org["id"])
    other = api.contact("Elsewhere")
    deal = api.deal("Big deal", organization_id=org["id"])
    api.activity("On contact", contact_id=contact["id"], occurred_at="2026-06-01T09:00:00")
    api.activity("On deal", deal_id=deal["id"], occurred_at="2026-06-03T09:00:00")
    api.activity("On both", contact_id=contact["id"], deal_id=deal["id"], occurred_at="2026-06-02T09:00:00")
    api.activity("Not ours", contact_id=other["id"])

    body = client.get(f"/api/organizations/{org['id']}").json()
    assert [c["name"] for c in body["contacts"]] == ["Ada"]
    assert [d["name"] for d in body["deals"]] == ["Big deal"]
    assert [a["description"] for a in body["timeline"]] == ["On deal", "On both", "On contact"]


def test_update(api, client):
    org = api.org()
    edit = {"name": "Renamed", "industry": "Retail", "version": org["version"]}
    response = client.put(f"/api/organizations/{org['id']}", json=edit)
    assert response.status_code == 200
    assert response.json()["name"] == "Renamed"
    assert client.get(f"/api/organizations/{org['id']}").json()["industry"] == "Retail"


def test_404(client):
    assert client.get("/api/organizations/99").status_code == 404
    assert client.put("/api/organizations/99", json={"name": "X", "version": 1}).status_code == 404
    assert client.delete("/api/organizations/99").status_code == 404
