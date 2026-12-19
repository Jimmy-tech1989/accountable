"""R67: a save never silently overwrites a change made after the form was opened."""

from concurrent.futures import ThreadPoolExecutor

import pytest

KINDS = ["organizations", "contacts", "deals", "activities"]


@pytest.fixture
def sofia(sign_in):
    return sign_in("sofia.reyes@example.com")


@pytest.fixture
def opened(api) -> dict[str, dict]:
    """One record of each kind, as a form holds it."""
    contact = api.contact()
    return {
        "organizations": api.org(),
        "contacts": contact,
        "deals": api.deal(),
        "activities": api.activity(contact_id=contact["id"], follow_up_date="2026-06-20"),
    }


def text_field(kind: str) -> str:
    return "description" if kind == "activities" else "name"


def save(client, kind: str, form: dict, **changes):
    return client.put(f"/api/{kind}/{form['id']}", json={**form, **changes})


def everything(client) -> dict[str, list[dict]]:
    return {kind: client.get(f"/api/{kind}").json() for kind in KINDS}


@pytest.mark.parametrize("kind", KINDS)
def test_a_save_over_a_newer_version_is_refused(client, sofia, opened, kind):
    form, field = opened[kind], text_field(kind)
    theirs = save(sofia, kind, form, **{field: "Theirs"}).json()
    before = everything(client)

    response = save(client, kind, form, **{field: "Mine"})
    assert response.status_code == 409
    detail = response.json()["detail"]
    assert detail["message"]
    assert detail["changed_by"] == "Sofia Reyes"
    assert detail["changed_at"] == theirs["updated_at"]
    assert detail["current"] in before[kind]
    assert detail["current"][field] == "Theirs"
    assert everything(client) == before


@pytest.mark.parametrize("kind", KINDS)
def test_saving_anyway_uses_the_current_version_and_asks_again_after_another_change(client, sofia, opened, kind):
    form, field = opened[kind], text_field(kind)
    save(sofia, kind, form, **{field: "Theirs"})
    current = save(client, kind, form).json()["detail"]["current"]
    save(sofia, kind, current, **{field: "Theirs again"})

    refused = save(client, kind, form, version=current["version"], **{field: "Mine"})
    assert refused.status_code == 409
    latest = refused.json()["detail"]["current"]
    assert latest[field] == "Theirs again"

    saved = save(client, kind, form, version=latest["version"], **{field: "Mine"})
    assert saved.status_code == 200
    assert saved.json()[field] == "Mine"
    assert saved.json()["version"] == latest["version"] + 1


@pytest.mark.parametrize("kind", KINDS)
def test_a_deleted_record_is_missing_and_not_a_conflict(client, sofia, opened, kind):
    sofia.delete(f"/api/{kind}/{opened[kind]['id']}")
    assert save(client, kind, opened[kind]).status_code == 404


def test_the_same_persons_other_window_counts_too(client, opened):
    save(client, "contacts", opened["contacts"], name="First window")
    response = save(client, "contacts", opened["contacts"], name="Second window")
    assert response.status_code == 409
    assert response.json()["detail"]["changed_by"] == "Ed Donner"


def test_a_refused_stage_change_leaves_no_entry_and_no_move(api, client, sofia, opened):
    api.deal("Already there", stage="won")
    save(sofia, "deals", opened["deals"], name="Theirs")
    before = everything(client)
    assert save(client, "deals", opened["deals"], stage="won").status_code == 409
    assert everything(client) == before


def test_a_drag_and_done_are_never_refused_but_an_open_form_notices_them(client, sofia, opened):
    deal, entry = opened["deals"], opened["activities"]
    assert sofia.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "position": 0}).status_code == 200
    assert client.post(f"/api/deals/{deal['id']}/move", json={"stage": "new", "position": 0}).status_code == 200
    assert save(client, "deals", deal).status_code == 409

    assert sofia.patch(f"/api/activities/{entry['id']}/done", json={"done": True}).status_code == 200
    assert client.patch(f"/api/activities/{entry['id']}/done", json={"done": True}).status_code == 200
    assert save(client, "activities", entry).status_code == 409


def test_a_stage_change_entry_is_refused_with_plain_text(client, opened):
    deal = opened["deals"]
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "position": 0})
    entry = client.get(f"/api/activities?deal_id={deal['id']}").json()[0]
    response = save(client, "activities", entry, type="note", version=99)
    assert response.status_code == 409
    assert isinstance(response.json()["detail"], str)


@pytest.mark.parametrize("version", [0, -1, 2, 2**31, 10**30])
def test_any_other_version_is_refused(client, opened, version):
    assert save(client, "organizations", opened["organizations"], version=version).status_code == 409


def test_only_one_of_several_saves_at_once_wins(client, opened):
    with ThreadPoolExecutor(4) as pool:
        jobs = [pool.submit(save, client, "contacts", opened["contacts"], name=f"Save {n}") for n in range(4)]
        statuses = sorted(job.result().status_code for job in jobs)
    assert statuses == [200, 409, 409, 409]
