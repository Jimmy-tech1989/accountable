"""R31: board moves renumber both columns with no gaps or duplicates."""

from concurrent.futures import ThreadPoolExecutor

import pytest

import app.crm.deals as deals_module
from tests.conftest import TODAY


def column(api, *names, stage="new"):
    """Create deals so the column reads `names` top to bottom."""
    made = {}
    for name in reversed(names):
        made[name] = api.deal(name, stage=stage, close_date="2026-09-01")
    return made


def move(client, deal, stage, position):
    response = client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "position": position})
    assert response.status_code == 200, response.text
    return response.json()


def test_move_to_another_column_at_a_place(api, client):
    new = column(api, "A", "B", "C")
    column(api, "X", "Y", stage="proposal")
    rows = move(client, new["B"], "proposal", 1)
    assert api.board() == {"new": ["A", "C"], "proposal": ["X", "B", "Y"]}
    assert api.positions() == {"new": [0, 1], "proposal": [0, 1, 2]}
    # It returns every deal, so the client can replace its cache.
    assert len(rows) == 5
    moved = next(r for r in rows if r["name"] == "B")
    assert moved["stage"] == "proposal"
    assert moved["probability"] == 40


@pytest.mark.parametrize(
    "name, position, expected",
    [
        ("C", 0, ["C", "A", "B", "D"]),  # up
        ("A", 2, ["B", "C", "A", "D"]),  # down
        ("B", 3, ["A", "C", "D", "B"]),  # to the end
        ("B", 99, ["A", "C", "D", "B"]),  # past the end
        ("B", 1, ["A", "B", "C", "D"]),  # same place
    ],
)
def test_move_within_a_column(api, client, name, position, expected):
    new = column(api, "A", "B", "C", "D")
    move(client, new[name], "new", position)
    assert api.board()["new"] == expected
    assert api.positions() == {"new": [0, 1, 2, 3]}


def test_move_to_end_and_to_empty_column(api, client):
    new = column(api, "A", "B")
    column(api, "X", stage="qualified")
    move(client, new["A"], "qualified", 1)
    assert api.board()["qualified"] == ["X", "A"]
    move(client, new["B"], "negotiation", 0)
    assert api.board() == {"qualified": ["X", "A"], "negotiation": ["B"]}


def test_stage_rules_only_when_stage_changes(api, client):
    deal = api.deal("A", stage="proposal", probability=33, close_date="2026-09-01")
    api.deal("B", stage="proposal")
    rows = move(client, deal, "proposal", 1)
    same = next(r for r in rows if r["name"] == "A")
    assert same["probability"] == 33
    assert client.get(f"/api/activities?deal_id={deal['id']}").json() == []

    rows = move(client, deal, "won", 0)
    won = next(r for r in rows if r["name"] == "A")
    assert won["probability"] == 100
    assert won["close_date"] == TODAY.isoformat()
    entries = client.get(f"/api/activities?deal_id={deal['id']}").json()
    assert [e["description"] for e in entries] == ["Moved from Proposal to Won"]


def test_move_to_open_stage_keeps_close_date(api, client):
    deal = api.deal("A", stage="new", close_date="2026-09-01")
    rows = move(client, deal, "qualified", 0)
    assert rows[0]["close_date"] == "2026-09-01"


def test_failed_move_changes_nothing(api, client, monkeypatch):
    new = column(api, "A", "B", "C")
    column(api, "X", stage="proposal")
    before = client.get("/api/deals").json()

    def broken(*_args, **_kwargs):
        raise RuntimeError("disk full")

    monkeypatch.setattr(deals_module, "stage_change_entry", broken)
    response = client.post(f"/api/deals/{new['A']['id']}/move", json={"stage": "proposal", "position": 0})
    assert response.status_code == 500
    assert client.get("/api/deals").json() == before


def test_bad_moves(api, client):
    deal = api.deal()
    assert client.post("/api/deals/99/move", json={"stage": "new", "position": 0}).status_code == 404
    assert client.post(f"/api/deals/{deal['id']}/move", json={"stage": "maybe", "position": 0}).status_code == 422
    assert client.post(f"/api/deals/{deal['id']}/move", json={"stage": "new", "position": -1}).status_code == 422


def test_simultaneous_moves_leave_no_gaps_or_duplicates(api, client):
    made = column(api, *"ABCDEFGH")
    stages = ["qualified", "proposal", "new"]
    with ThreadPoolExecutor(4) as pool:
        for turn in range(12):
            jobs = [pool.submit(move, client, made[n], stages[(turn + i) % 3], i % 2) for i, n in enumerate("ABCD")]
            for job in jobs:
                job.result()
            for stage, positions in api.positions().items():
                assert positions == list(range(len(positions))), (turn, stage)
