"""The dashboard's figures (R36 to R41), each from a plain function over the deal and activity lists."""

from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import Engine

from app.crm.activities import activity_query, to_dict as activity_dict
from app.crm.deals import deal_rows, expected_cents
from app.crm.tables import OPEN_STAGES, STAGES, activities
from app.db import get_engine, today

router = APIRouter(tags=["dashboard"])

FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]


def last_12_months(on: date) -> list[tuple[int, int]]:
    """(year, month) for the 11 months before this one, then this one."""
    months = []
    year, month = on.year, on.month
    for _ in range(12):
        months.append((year, month))
        year, month = (year, month - 1) if month > 1 else (year - 1, 12)
    return list(reversed(months))


def won_by_month(deals: list[dict], on: date) -> list[dict]:
    """R37: revenue won and deals won per month, by close date, zero when empty."""
    rows = []
    for year, month in last_12_months(on):
        won = [
            d
            for d in deals
            if d["stage"] == "won" and d["close_date"] and (d["close_date"].year, d["close_date"].month) == (year, month)
        ]
        rows.append(
            {
                "month": f"{year:04d}-{month:02d}",
                "won_cents": sum(d["value_cents"] for d in won),
                "won_count": len(won),
            }
        )
    return rows


def headline(deals: list[dict], months: list[dict], overdue_count: int) -> dict:
    """R36."""
    open_deals = [d for d in deals if d["stage"] in OPEN_STAGES]
    return {
        "open_value_cents": sum(d["value_cents"] for d in open_deals),
        "open_expected_cents": sum(d["expected_cents"] for d in open_deals),
        "open_count": len(open_deals),
        "won_this_month_cents": months[-1]["won_cents"],
        "won_this_month_count": months[-1]["won_count"],
        "overdue_count": overdue_count,
        "won_12_months_cents": sum(m["won_cents"] for m in months),
    }


def pipeline_by_stage(deals: list[dict]) -> list[dict]:
    """R38: count, value and expected revenue for each open stage."""
    rows = []
    for stage in OPEN_STAGES:
        in_stage = [d for d in deals if d["stage"] == stage]
        rows.append(
            {
                "stage": stage,
                "count": len(in_stage),
                "value_cents": sum(d["value_cents"] for d in in_stage),
                "expected_cents": sum(expected_cents(d["value_cents"], d["probability"]) for d in in_stage),
            }
        )
    return rows


def funnel(deals: list[dict]) -> list[dict]:
    """R39 and concern 3: each open or Won deal counts in its stage and every stage before it; Lost is left out."""
    rows = []
    for stage in FUNNEL_STAGES:
        reached = [
            d for d in deals if d["stage"] != "lost" and STAGES.index(d["stage"]) >= STAGES.index(stage)
        ]
        rows.append({"stage": stage, "count": len(reached), "value_cents": sum(d["value_cents"] for d in reached)})
    return rows


def follow_ups(entries: list[dict]) -> dict:
    """R41: overdue oldest first, then upcoming soonest first. Done ones and stage changes are left out."""
    open_ones = [
        a for a in entries if a["type"] != "stage_change" and a["follow_up_date"] is not None and not a["done"]
    ]

    def key(a: dict):
        return (a["follow_up_date"], a["occurred_at"], a["id"])

    return {
        "overdue": sorted((a for a in open_ones if a["overdue"]), key=key),
        "upcoming": sorted((a for a in open_ones if not a["overdue"]), key=key),
    }


@router.get("/dashboard")
def dashboard(engine: Engine = Depends(get_engine), on: date = Depends(today)) -> dict:
    with engine.connect() as conn:
        deals = deal_rows(conn, on)
        recent = [activity_dict(r, on) for r in conn.execute(activity_query().limit(10))]
        with_follow_up = [
            activity_dict(r, on) for r in conn.execute(activity_query().where(activities.c.follow_up_date.is_not(None)))
        ]
    months = won_by_month(deals, on)
    tasks = follow_ups(with_follow_up)
    return {
        "today": on,
        "headline": headline(deals, months, len(tasks["overdue"])),
        "months": months,
        "pipeline": pipeline_by_stage(deals),
        "funnel": funnel(deals),
        "recent": recent,
        "follow_ups": tasks,
    }
