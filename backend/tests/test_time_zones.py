"""R65: "today" is the user's own date, from the time zone their browser sends."""

from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest

from app.db import now, today
from app.main import app
from tests.conftest import ED

# Always on different dates: one is UTC+14 and the other UTC-11.
KIRITIMATI = "Pacific/Kiritimati"
PAGO_PAGO = "Pacific/Pago_Pago"


@pytest.mark.parametrize(
    "moment, zone, expected",
    [
        ((2026, 6, 15, 3, 59), "America/New_York", date(2026, 6, 14)),
        ((2026, 6, 15, 4, 0), "America/New_York", date(2026, 6, 15)),
        ((2026, 6, 15, 14, 59), "Asia/Tokyo", date(2026, 6, 15)),
        ((2026, 6, 15, 15, 0), "Asia/Tokyo", date(2026, 6, 16)),
    ],
)
def test_today_either_side_of_midnight(moment, zone, expected):
    assert today(ZoneInfo(zone), datetime(*moment, tzinfo=UTC)) == expected


@pytest.mark.parametrize("zone", ["Europe/London", "Asia/Calcutta", "Europe/Kiev", "UTC", "Etc/GMT+5"])
def test_zones_a_browser_can_send(sign_in, zone):
    assert sign_in(ED, zone).get("/api/deals").status_code == 200


@pytest.mark.parametrize("zone", ["", "Mars/Olympus", "europe/london", "../../etc/passwd", "/etc/localtime", "Europe"])
def test_an_unknown_zone_is_refused(sign_in, zone):
    refused = sign_in(ED, zone).get("/api/deals")
    assert refused.status_code == 422
    assert [problem["field"] for problem in refused.json()["detail"]] == ["time_zone"]


@pytest.mark.parametrize("path", ["/api/me", "/api/organizations", "/api/dashboard"])
def test_a_missing_zone_is_refused(client, path):
    del client.headers["X-Time-Zone"]
    refused = client.get(path)
    assert refused.status_code == 422
    assert refused.json()["detail"][0]["field"] == "time_zone"


def test_late_and_the_close_date_follow_the_browser(sign_in, api):
    """At 10:30 UTC on the 15th it's the 16th in Kiritimati and still the 14th in Pago Pago."""
    in_kiritimati, in_pago_pago = sign_in(ED, KIRITIMATI), sign_in(ED, PAGO_PAGO)
    deal = api.deal(close_date="2026-06-15")
    path = f"/api/deals/{deal['id']}"
    assert in_kiritimati.get(path).json()["late"] is True
    assert in_pago_pago.get(path).json()["late"] is False

    in_pago_pago.post(f"{path}/move", json={"stage": "won", "position": 0})
    assert in_kiritimati.get(path).json()["close_date"] == "2026-06-14"


def test_overdue_and_won_this_month_follow_the_browser(sign_in, api):
    """At 11:00 UTC on 30 June it's already July in Kiritimati."""
    app.dependency_overrides[now] = lambda: datetime(2026, 6, 30, 11, 0, tzinfo=UTC)
    api.activity(contact_id=api.contact()["id"], follow_up_date="2026-06-30")
    api.deal(stage="won", value_cents=500_00, close_date="2026-06-30")

    def seen_from(zone: str) -> tuple:
        shown = sign_in(ED, zone).get("/api/dashboard").json()
        return shown["today"], shown["headline"]["overdue_count"], shown["headline"]["won_this_month_cents"]

    assert seen_from(KIRITIMATI) == ("2026-07-01", 1, 0)
    assert seen_from(PAGO_PAGO) == ("2026-06-30", 0, 500_00)


def test_times_come_back_in_utc(client, api):
    contact = api.contact()
    body = {"type": "call", "description": "x", "contact_id": contact["id"], "occurred_at": "2026-06-10T09:00:00+09:00"}
    saved = client.post("/api/activities", json=body).json()
    assert datetime.fromisoformat(saved["occurred_at"]) == datetime(2026, 6, 10, 0, 0, tzinfo=UTC)
    assert datetime.fromisoformat(saved["occurred_at"]).utcoffset() == timedelta(0)
