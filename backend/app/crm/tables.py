"""The CRM's four tables. Delete rules live in the database (spec, Data model)."""

from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    ForeignKey,
    Integer,
    Table,
    Text,
    column,
    or_,
)

from app.db import UtcDateTime, metadata
from app.people import people

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_TYPES = ["note", "call", "email", "stage_change"]


def _history() -> list[Column]:
    """Who added and last changed the record, and when (R57).

    Nothing here updates by itself, because some updates, such as renumbering a column on the
    board, don't count as changing the record.
    """
    return [
        Column("created_at", UtcDateTime, nullable=False),
        Column("created_by", Text, ForeignKey(people.c.id), nullable=False),
        Column("updated_at", UtcDateTime, nullable=False),
        Column("updated_by", Text, ForeignKey(people.c.id), nullable=False),
        Column("version", Integer, nullable=False, default=1),
    ]


def added(person_id: str, at: datetime) -> dict:
    """The history of a new record."""
    return {"created_at": at, "created_by": person_id, "updated_at": at, "updated_by": person_id}


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    *_history(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("email", Text),
    Column("phone", Text),
    Column("job_title", Text),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", Text, nullable=False, default="lead"),
    *_history(),
    CheckConstraint(column("status").in_(STATUSES), name="contact_status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", Text, nullable=False),
    Column("value_cents", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Integer, nullable=False, default=0),
    *_history(),
    CheckConstraint(column("stage").in_(STAGES), name="deal_stage"),
    CheckConstraint(column("value_cents") >= 0, name="deal_value"),
    CheckConstraint(column("probability").between(0, 100), name="deal_probability"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", Text, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", Text, nullable=False),
    Column("occurred_at", UtcDateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    *_history(),
    CheckConstraint(column("type").in_(ACTIVITY_TYPES), name="activity_type"),
    CheckConstraint(
        or_(column("contact_id").is_not(None), column("deal_id").is_not(None)),
        name="activity_link",
    ),
)
