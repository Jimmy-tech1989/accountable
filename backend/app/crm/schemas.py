"""Request and response models. Validation rules follow R16, with plain-word messages."""

import math
import re
from datetime import date, datetime
from typing import Annotated, Literal, LiteralString

from fastapi import HTTPException
from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator
from pydantic_core import PydanticCustomError

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
EntryType = Literal["note", "call", "email"]

# A website is a domain with at least one dot, with or without http(s)://, and an optional path.
WEBSITE = re.compile(r"^(https?://)?([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(:\d+)?(/\S*)?$", re.IGNORECASE)

# $10 billion: far above any real deal, and low enough that totals stay exact in SQLite and the browser.
MAX_VALUE_CENTS = 1_000_000_000_000

# SQLite's largest integer. A bigger number can't be a record, and SQLite would raise an error on it.
MAX_ID = 2**63 - 1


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

    @field_validator("follow_up_date", mode="before")
    @classmethod
    def _follow_up(cls, value):
        return _clean(value)

    @model_validator(mode="after")
    def _linked(self):
        if self.contact_id is None and self.deal_id is None:
            raise PydanticCustomError("link", "Choose a contact or a deal, or both")
        return self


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
}


def field_error(field: str, msg: str) -> HTTPException:
    """A 422 in the same shape as the validation handler in main.py."""
    return HTTPException(422, detail=[{"loc": ["body", field], "field": field, "msg": msg, "type": "invalid"}])


def not_found(kind: str) -> HTTPException:
    return HTTPException(404, detail=f"{kind} not found")
