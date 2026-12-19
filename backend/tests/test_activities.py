def body(**fields):
    return {"type": "call", "description": "Call", "occurred_at": "2026-06-10T09:00:00Z", **fields}


def test_create_needs_a_contact_or_a_deal(api, client):
    assert client.post("/api/activities", json=body()).status_code == 422
    contact = api.contact()
    deal = api.deal()
    assert client.post("/api/activities", json=body(contact_id=contact["id"])).status_code == 201
    assert client.post("/api/activities", json=body(deal_id=deal["id"])).status_code == 201
    both = client.post("/api/activities", json=body(contact_id=contact["id"], deal_id=deal["id"])).json()
    assert both["contact_name"] == "Ada Lane"
    assert both["deal_name"] == "Deal"


def test_stage_change_entries_cannot_be_created_edited_or_deleted(api, client):
    deal = api.deal(stage="new")
    assert client.post("/api/activities", json=body(type="stage_change", deal_id=deal["id"])).status_code == 422
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified", "position": 0})
    entry = client.get(f"/api/activities?deal_id={deal['id']}").json()[0]
    assert entry["type"] == "stage_change"
    assert client.put(f"/api/activities/{entry['id']}", json=body(deal_id=deal["id"], version=1)).status_code == 409
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 409
    assert client.patch(f"/api/activities/{entry['id']}/done", json={"done": True}).status_code == 409


def test_update_and_delete(api, client):
    contact = api.contact()
    entry = api.activity("Old text", contact_id=contact["id"])
    edit = body(description="New text", contact_id=contact["id"], version=entry["version"])
    changed = client.put(f"/api/activities/{entry['id']}", json=edit)
    assert changed.json()["description"] == "New text"
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 204
    assert client.get("/api/activities").json() == []
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 404


def test_done_toggle(api, client):
    contact = api.contact()
    entry = api.activity(contact_id=contact["id"], follow_up_date="2026-06-01")
    assert entry["overdue"] is True
    done = client.patch(f"/api/activities/{entry['id']}/done", json={"done": True}).json()
    assert done["done"] is True
    assert done["overdue"] is False
    undone = client.patch(f"/api/activities/{entry['id']}/done", json={"done": False}).json()
    assert undone["done"] is False


def test_overdue_rule(api):
    contact = api.contact()
    assert api.activity(contact_id=contact["id"], follow_up_date="2026-06-14")["overdue"] is True
    assert api.activity(contact_id=contact["id"], follow_up_date="2026-06-15")["overdue"] is False
    assert api.activity(contact_id=contact["id"])["overdue"] is False


def test_lists_by_contact_and_by_deal(api, client):
    ada = api.contact("Ada")
    bo = api.contact("Bo")
    deal = api.deal()
    api.activity("Ada only", contact_id=ada["id"], occurred_at="2026-06-01T09:00:00")
    api.activity("Ada and deal", contact_id=ada["id"], deal_id=deal["id"], occurred_at="2026-06-02T09:00:00")
    api.activity("Bo only", contact_id=bo["id"])

    by_ada = [a["description"] for a in client.get(f"/api/activities?contact_id={ada['id']}").json()]
    assert by_ada == ["Ada and deal", "Ada only"]
    by_deal = [a["description"] for a in client.get(f"/api/activities?deal_id={deal['id']}").json()]
    assert by_deal == ["Ada and deal"]
    assert len(client.get("/api/activities").json()) == 3
