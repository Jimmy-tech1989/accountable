"""R16: the backend refuses bad input with a 422 that names the field in plain words."""

import pytest


def errors(response) -> dict[str, str]:
    assert response.status_code == 422, response.text
    return {e["field"]: e["msg"] for e in response.json()["detail"]}


@pytest.mark.parametrize(
    "path, body, field, message",
    [
        ("/api/organizations", {}, "name", "Name is required"),
        ("/api/organizations", {"name": "  "}, "name", "Name is required"),
        ("/api/contacts", {"name": ""}, "name", "Name is required"),
        ("/api/deals", {"stage": "new", "value_cents": 0}, "name", "Name is required"),
        ("/api/deals", {"name": "D", "value_cents": 0}, "stage", "Stage is required"),
        ("/api/deals", {"name": "D", "stage": "new"}, "value_cents", "Value is required"),
        ("/api/deals", {"name": "D", "stage": "new", "value_cents": ""}, "value_cents", "Value is required"),
        (
            "/api/activities",
            {"type": "note", "occurred_at": "2026-06-01T10:00", "contact_id": 1},
            "description",
            "Description is required",
        ),
        ("/api/activities", {"type": "note", "description": "x", "contact_id": 1}, "occurred_at", "Date is required"),
        (
            "/api/activities",
            {"description": "x", "occurred_at": "2026-06-01T10:00", "contact_id": 1},
            "type",
            "Type is required",
        ),
    ],
)
def test_required_fields(client, path, body, field, message):
    assert errors(client.post(path, json=body))[field] == message


def test_bad_email(client):
    msg = errors(client.post("/api/contacts", json={"name": "A", "email": "not-an-email"}))["email"]
    assert msg == "Email must be an address such as name@example.com"


def test_empty_email_is_allowed(client):
    response = client.post("/api/contacts", json={"name": "A", "email": ""})
    assert response.status_code == 201
    assert response.json()["email"] is None


@pytest.mark.parametrize("website", ["not a site", "http://", "localhost", "ftp://example.com"])
def test_bad_website(client, website):
    msg = errors(client.post("/api/organizations", json={"name": "O", "website": website}))["website"]
    assert msg == "Website must be a web address, such as example.com"


@pytest.mark.parametrize("website", ["example.com", "https://www.example.co.uk/about", "http://shop.example.com"])
def test_good_website(client, website):
    assert client.post("/api/organizations", json={"name": "O", "website": website}).status_code == 201


@pytest.mark.parametrize(
    "fields, field, message",
    [
        ({"value_cents": -1}, "value_cents", "Value must be zero or more"),
        ({"value_cents": "lots"}, "value_cents", "Value must be a number"),
        ({"value_cents": 1_000_000_000_001}, "value_cents", "Value must be $10 billion or less"),
        ({"value_cents": 10**400}, "value_cents", "Value must be $10 billion or less"),
        ({"value_cents": "nan"}, "value_cents", "Value must be a number"),
        ({"probability": 101}, "probability", "Probability must be a whole number from 0 to 100"),
        ({"probability": -5}, "probability", "Probability must be a whole number from 0 to 100"),
        ({"stage": "maybe"}, "stage", "Stage must be one of the pipeline stages"),
        ({"close_date": "soon"}, "close_date", "Close date must be a date"),
    ],
)
def test_deal_rules(client, fields, field, message):
    body = {"name": "D", "stage": "new", "value_cents": 0, **fields}
    assert errors(client.post("/api/deals", json=body))[field] == message


def test_activity_needs_a_link(client):
    body = {"type": "note", "description": "x", "occurred_at": "2026-06-01T10:00"}
    assert errors(client.post("/api/activities", json=body))["contact_id"] == "Choose a contact or a deal, or both"


def test_contact_status_must_be_known(client):
    msg = errors(client.post("/api/contacts", json={"name": "A", "status": "friend"}))["status"]
    assert msg == "Status must be lead, qualified or customer"


def test_links_must_exist(client):
    assert errors(client.post("/api/contacts", json={"name": "A", "organization_id": 99}))["organization_id"]
    assert errors(client.post("/api/deals", json={"name": "D", "stage": "new", "value_cents": 0, "contact_id": 99}))[
        "contact_id"
    ]


def test_largest_value_is_saved(client):
    response = client.post("/api/deals", json={"name": "D", "stage": "new", "value_cents": 1_000_000_000_000})
    assert response.status_code == 201
    assert response.json()["value_cents"] == 1_000_000_000_000


HUGE = 99999999999999999999  # more than SQLite's largest integer


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals"])
@pytest.mark.parametrize("number", [HUGE, -HUGE])
def test_a_record_number_out_of_range_is_refused(client, kind, number):
    assert client.get(f"/api/{kind}/{number}").status_code == 422
    assert client.get(f"/api/{kind}/{number}/delete-impact").status_code == 422
    assert client.delete(f"/api/{kind}/{number}").status_code == 422


def test_a_link_out_of_range_is_refused(client):
    contact = client.post("/api/contacts", json={"name": "A", "organization_id": HUGE})
    assert errors(contact)["organization_id"] == "Organization is not a record number"
    deal = client.post("/api/deals", json={"name": "D", "stage": "new", "value_cents": 0, "contact_id": HUGE})
    assert errors(deal)["contact_id"] == "Contact is not a record number"
    for field in ("contact_id", "deal_id"):
        assert client.get("/api/activities", params={field: HUGE}).status_code == 422
