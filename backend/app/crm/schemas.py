"""What the CRM's routes share: request models, who changed a record, and errors.

Validation rules follow R16, with plain-word messages.
"""

import math
import re
from datetime import UTC, date, datetime
from typing import Annotated, Literal, LiteralString

from fastapi import HTTPException
from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    ValidationInfo,
    field_validator,
    model_validator,
)
from pydantic_core import PydanticCustomError, to_jsonable_python
from sqlalchemy import Connection, Row, Select, Table

from app.people import Person, name_from_email, people

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
EntryType = Literal["note", "call", "email"]

# A website is a domain with at least one dot, with or without http(s)://, and an optional path.
WEBSITE = re.compile(r"^(https?://)?([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(:\d+)?(/\S*)?$", re.IGNORECASE)

# $10 billion: far above any real deal, and low enough that totals stay exact in SQLite and the browser.
MAX_VALUE_CENTS = 1_000_000_000_000

# Postgres's largest ordinary integer. A bigger number can't be a record, and Postgres would raise an error on it.
MAX_ID = 2**31 - 1


def _record_id(value: int) -> int:
    if not 0 <= value <= MAX_ID:
        raise PydanticCustomError("record_id", "That is not a record number")
    return value


RecordId = Annotated[int, AfterValidator(_record_id)]


def _clean(value):
    """Trim text and treat an empty string as not given."""
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _required(label: LiteralString):
    def check(value):
        value = _clean(value)
        if value is None:
            raise PydanticCustomError("required", f"{label} is required")
        return value

    return check


class In(BaseModel):
    model_config = ConfigDict(extra="ignore")

    @field_validator("*", mode="before")
    @classmethod
    def _storable_text(cls, value, info: ValidationInfo):
        """Postgres refuses a NUL, and half of a surrogate pair can't be written as UTF-8."""
        if isinstance(value, str) and re.search("[\x00\ud800-\udfff]", value):
            label = FIELD_LABELS.get(info.field_name or "", "This field")
            raise PydanticCustomError("text", "{label} has a character that can't be saved", {"label": label})
        return value


# Organizations


class OrganizationIn(In):
    name: str
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    _name = field_validator("name", mode="before")(_required("Name"))
    _optional = field_validator("website", "industry", "notes", mode="before")(_clean)

    @field_validator("website")
    @classmethod
    def _website(cls, value):
        if value is not None and not WEBSITE.match(value):
            raise PydanticCustomError("website", "Website must be a web address, such as example.com")
        return value


class OrganizationEdit(OrganizationIn):
    version: int


# Contacts


class ContactIn(In):
    name: str
    email: EmailStr | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: RecordId | None = None
    status: Status = "lead"

    _name = field_validator("name", mode="before")(_required("Name"))
    _optional = field_validator("email", "phone", "job_title", mode="before")(_clean)

    @field_validator("email", mode="wrap")
    @classmethod
    def _email(cls, value, handler):
        try:
            return handler(value)
        except ValueError:
            raise PydanticCustomError("email", "Email must be an address such as name@example.com")

    @field_validator("status", mode="before")
    @classmethod
    def _status(cls, value):
        value = _clean(value) or "lead"
        if value not in ("lead", "qualified", "customer"):
            raise PydanticCustomError("status", "Status must be lead, qualified or customer")
        return value


class ContactEdit(ContactIn):
    version: int


# Deals


class DealIn(In):
    name: str
    organization_id: RecordId | None = None
    contact_id: RecordId | None = None
    stage: Stage
    value_cents: int
    # Left out (None) means the stage's usual probability (R11, concern 6).
    probability: int | None = None
    close_date: date | None = None

    _name = field_validator("name", mode="before")(_required("Name"))

    @field_validator("stage", mode="before")
    @classmethod
    def _stage(cls, value):
        value = _clean(value)
        if value is None:
            raise PydanticCustomError("required", "Stage is required")
        if value not in ("new", "qualified", "proposal", "negotiation", "won", "lost"):
            raise PydanticCustomError("stage", "Stage must be one of the pipeline stages")
        return value

    @field_validator("value_cents", mode="before")
    @classmethod
    def _value(cls, value):
        value = _clean(value)
        if value is None:
            raise PydanticCustomError("required", "Value is required")
        if isinstance(value, bool) or not isinstance(value, (int, float, str)):
            raise PydanticCustomError("value", "Value must be a number")
        try:
            number = float(value)
        except OverflowError:
            number = math.inf
        except ValueError:
            raise PydanticCustomError("value", "Value must be a number")
        if math.isnan(number):
            raise PydanticCustomError("value", "Value must be a number")
        if number < 0:
            raise PydanticCustomError("value", "Value must be zero or more")
        if number > MAX_VALUE_CENTS:
            raise PydanticCustomError("value", "Value must be $10 billion or less")
        if number != int(number):
            raise PydanticCustomError("value", "Value must be in whole cents")
        return int(number)

    @field_validator("probability", mode="before")
    @classmethod
    def _probability(cls, value):
        value = _clean(value)
        if value is None:
            return None
        try:
            number = float(value)
        except (TypeError, ValueError):
            raise PydanticCustomError("probability", "Probability must be a number from 0 to 100")
        if not 0 <= number <= 100 or number != int(number):
            raise PydanticCustomError("probability", "Probability must be a whole number from 0 to 100")
        return int(number)

    @field_validator("close_date", mode="before")
    @classmethod
    def _close_date(cls, value):
        return _clean(value)


class DealEdit(DealIn):
    version: int


class MoveIn(In):
    stage: Stage
    position: int = Field(ge=0)


# Activities


class ActivityIn(In):
    type: EntryType
    contact_id: RecordId | None = None
    deal_id: RecordId | None = None
    description: str
    occurred_at: datetime
    follow_up_date: date | None = None
    done: bool = False

    _description = field_validator("description", mode="before")(_required("Description"))

    @field_validator("type", mode="before")
    @classmethod
    def _type(cls, value):
        value = _clean(value)
        if value is None:
            raise PydanticCustomError("required", "Type is required")
        if value not in ("note", "call", "email"):
            raise PydanticCustomError("type", "Type must be note, call or email")
        return value

    @field_validator("occurred_at", mode="before")
    @classmethod
    def _occurred_at(cls, value):
        value = _clean(value)
        if value is None:
            raise PydanticCustomError("required", "Date is required")
        return value

    @field_validator("occurred_at")
    @classmethod
    def _in_utc(cls, value: datetime):
        if value.tzinfo is None:
            raise PydanticCustomError("offset", "Date must say which time zone it is in")
        try:
            return value.astimezone(UTC)
        except OverflowError:
            raise PydanticCustomError("date_range", "Date is too far in the past or the future")

    @field_validator("follow_up_date", mode="before")
    @classmethod
    def _follow_up(cls, value):
        return _clean(value)

    @model_validator(mode="after")
    def _linked(self):
        if self.contact_id is None and self.deal_id is None:
            raise PydanticCustomError("link", "Choose a contact or a deal, or both")
        return self


class ActivityEdit(ActivityIn):
    version: int


class DoneIn(In):
    done: bool


# Labels used when FastAPI's own messages need replacing with plain words.
FIELD_LABELS = {
    "name": "Name",
    "website": "Website",
    "industry": "Industry",
    "notes": "Notes",
    "email": "Email",
    "phone": "Phone",
    "job_title": "Job title",
    "organization_id": "Organization",
    "contact_id": "Contact",
    "deal_id": "Deal",
    "status": "Status",
    "stage": "Stage",
    "value_cents": "Value",
    "probability": "Probability",
    "close_date": "Close date",
    "position": "Position",
    "type": "Type",
    "description": "Description",
    "occurred_at": "Date",
    "follow_up_date": "Follow-up date",
    "done": "Done",
    "version": "Version",
}


# Who added and last changed a record (R57), and refused saves (R67)

_adder = people.alias("adder")
_changer = people.alias("changer")


def with_people(query: Select, table: Table) -> Select:
    """Add the emails that `record` turns into names."""
    return (
        query.add_columns(_adder.c.email.label("created_by_email"), _changer.c.email.label("updated_by_email"))
        .join(_adder, table.c.created_by == _adder.c.id)
        .join(_changer, table.c.updated_by == _changer.c.id)
    )


def record(row: Row) -> dict:
    """The row as the API returns it, with people's names in place of their ids."""
    data = dict(row._mapping)
    for moment in ("created", "updated"):
        del data[f"{moment}_by"]
        data[f"{moment}_by_name"] = name_from_email(data.pop(f"{moment}_by_email"))
    return data


def check_version(current: dict, opened_version: int) -> None:
    """R67: refuse a save from a form that was opened before the record's latest change."""
    if opened_version == current["version"]:
        return
    conflict = {
        "message": "This was changed after you opened it, so your changes weren't saved",
        "changed_by": current["updated_by_name"],
        "changed_at": current["updated_at"],
        "current": current,
    }
    raise HTTPException(409, detail=to_jsonable_python(conflict))


def save_change(conn: Connection, table: Table, current: dict, me: Person, at: datetime, **values) -> None:
    """Update the record and count it as changed. `current` has to be read in the same transaction."""
    conn.execute(
        table.update()
        .where(table.c.id == current["id"])
        .values(**values, updated_at=at, updated_by=me.id, version=current["version"] + 1)
    )


def field_error(field: str, msg: str) -> HTTPException:
    """A 422 in the same shape as the validation handler in main.py."""
    return HTTPException(422, detail=[{"loc": ["body", field], "field": field, "msg": msg, "type": "invalid"}])


def not_found(kind: str) -> HTTPException:
    return HTTPException(404, detail=f"{kind} not found")
