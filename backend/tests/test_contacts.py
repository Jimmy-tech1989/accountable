def test_create_defaults_to_lead(api):
    contact = api.contact("Ada", email="ada@example.com", phone="555", job_title="CTO")
    assert contact["status"] == "lead"
    assert contact["email"] == "ada@example.com"


def test_status_filter(api, client):
    api.contact("Lead one")
    api.contact("Qualified one", status="qualified")
    api.contact("Customer one", status="customer")
    api.contact("Customer two", status="customer")

    assert len(client.get("/api/contacts").json()) == 4
    names = [c["name"] for c in client.get("/api/contacts?status=customer").json()]
    assert names == ["Customer one", "Customer two"]
    assert [c["name"] for c in client.get("/api/contacts?status=lead").json()] == ["Lead one"]
    assert client.get("/api/contacts?status=friend").status_code == 422


def test_get_with_organization_deals_and_timeline(api, client):
    org = api.org("Northwind Ltd")
    contact = api.contact("Ada", organization_id=org["id"])
    api.deal("Hers", contact_id=contact["id"])
    api.deal("Not hers")
    api.activity("Older", contact_id=contact["id"], occurred_at="2026-06-01T09:00:00")
    api.activity("Newer", contact_id=contact["id"], occurred_at="2026-06-02T09:00:00")

    body = client.get(f"/api/contacts/{contact['id']}").json()
    assert body["organization_id"] == org["id"]
    assert body["organization_name"] == "Northwind Ltd"
    assert [d["name"] for d in body["deals"]] == ["Hers"]
    assert [a["description"] for a in body["timeline"]] == ["Newer", "Older"]


def test_update(api, client):
    contact = api.contact("Ada")
    edit = {"name": "Ada Lane", "status": "customer", "version": contact["version"]}
    response = client.put(f"/api/contacts/{contact['id']}", json=edit)
    assert response.json()["status"] == "customer"
    assert client.get(f"/api/contacts/{contact['id']}").json()["name"] == "Ada Lane"


def test_404(client):
    assert client.get("/api/contacts/99").status_code == 404
