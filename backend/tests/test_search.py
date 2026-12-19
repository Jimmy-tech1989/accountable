"""R60 to R62: the search in the top bar."""

import pytest


@pytest.fixture
def search(client):
    def get(text: str) -> dict:
        response = client.get("/api/search", params={"q": text})
        assert response.status_code == 200, response.text
        return response.json()

    return get


def names(group: dict) -> list[str]:
    return [row["name"] for row in group["results"]]


def test_finds_each_kind_of_record_by_part_of_its_name(api, search):
    org = api.org("Harbor Freightways")
    contact = api.contact("Barbora Lane", organization_id=org["id"])
    deal = api.deal("New harbor cranes", stage="proposal", organization_id=org["id"])
    api.deal("Something else")

    assert search("ARBO") == {
        "organizations": {"found": 1, "results": [{"id": org["id"], "name": "Harbor Freightways"}]},
        "contacts": {
            "found": 1,
            "results": [{"id": contact["id"], "name": "Barbora Lane", "organization_name": "Harbor Freightways"}],
        },
        "deals": {
            "found": 1,
            "results": [
                {
                    "id": deal["id"],
                    "name": "New harbor cranes",
                    "stage": "proposal",
                    "organization_name": "Harbor Freightways",
                }
            ],
        },
    }


def test_a_contact_or_deal_without_an_organization_is_found_too(api, search):
    api.contact("Ada Lane")
    api.deal("Ada's order")
    found = search("ada")
    assert [found[kind]["results"][0]["organization_name"] for kind in ("contacts", "deals")] == [None, None]


@pytest.mark.parametrize("typed", ["élan", "ÉLAN", "  Élan ", "e\u0301lan"])
def test_accented_letters_in_any_case_or_form(api, search, typed):
    api.org("Élan Vital")
    assert names(search(typed)["organizations"]) == ["Élan Vital"]


@pytest.mark.parametrize("typed, expected", [("%", ["100% Organic"]), ("_", ["Snake_case Ltd"])])
def test_percent_and_underscore_are_ordinary_text(api, search, typed, expected):
    for name in ("100% Organic", "Snake_case Ltd", "Plain Ltd"):
        api.org(name)
    assert names(search(typed)["organizations"]) == expected


def test_only_names_are_searched(api, search):
    api.org("Northwind", notes="Met at the fair", website="fair.example.com")
    api.contact("Ada Lane", email="fair@example.com")
    assert [group["found"] for group in search("fair").values()] == [0, 0, 0]


def test_names_that_start_with_the_text_come_first_then_by_alphabet(api, search):
    for name in ("The Eden", "edge", "Édith", "Eddy", "Bed Co"):
        api.org(name)
    # "Édith" doesn't have "ed" in it, because the accent counts when matching.
    assert names(search("ed")["organizations"]) == ["Eddy", "edge", "Bed Co", "The Eden"]


def test_accents_dont_change_the_order(api, search):
    for name in ("Zebra Co", "Élan Co", "Fern Co", "Dune Co"):
        api.org(name)
    assert names(search("co")["organizations"]) == ["Dune Co", "Élan Co", "Fern Co", "Zebra Co"]


def test_five_of_each_with_the_number_found(api, search):
    for number in range(7):
        api.contact(f"Sam {number}")
    found = search("sam")["contacts"]
    assert found["found"] == 7
    assert names(found) == [f"Sam {number}" for number in range(5)]


@pytest.mark.parametrize("typed", ["", "   "])
def test_nothing_typed_finds_nothing(api, search, typed):
    api.org("Northwind")
    assert search(typed)["organizations"] == {"found": 0, "results": []}
