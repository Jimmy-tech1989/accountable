"""The FastAPI app. Each part of the app (the CRM for now) mounts its routes under /api."""

from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import inspect

from app.crm import activities, contacts, dashboard, deals, organizations
from app.crm.schemas import FIELD_LABELS
from app.db import get_engine, metadata


def start_database() -> None:
    """R3: a new database is created and filled with the sample data. An existing one is left alone.

    New means it has no tables yet, so a first start that was cut short is seeded by the next one.
    """
    from app.seed import seed

    engine = get_engine()
    if inspect(engine).get_table_names():
        metadata.create_all(engine)
    else:
        seed(engine)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    start_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)
api = APIRouter(prefix="/api")


@api.get("/health")
def health() -> dict:
    return {"ok": True}


for part in (organizations, contacts, deals, activities, dashboard):
    api.include_router(part.router)
app.include_router(api)


PLAIN_MESSAGES = {
    "missing": "{label} is required",
    "string_type": "{label} must be text",
    "int_parsing": "{label} must be a whole number",
    "int_type": "{label} must be a whole number",
    "int_from_float": "{label} must be a whole number",
    "bool_parsing": "{label} must be yes or no",
    "bool_type": "{label} must be yes or no",
    "date_from_datetime_parsing": "{label} must be a date",
    "date_parsing": "{label} must be a date",
    "date_type": "{label} must be a date",
    "datetime_from_date_parsing": "{label} must be a date and time",
    "datetime_parsing": "{label} must be a date and time",
    "datetime_type": "{label} must be a date and time",
    "literal_error": "{label} is not one of the choices",
    "record_id": "{label} is not a record number",
    "greater_than_equal": "{label} must be zero or more",
}


@app.exception_handler(RequestValidationError)
async def plain_validation_errors(_request: Request, exc: RequestValidationError) -> JSONResponse:
    """R16: a 422 that names the field and says what's wrong in plain words."""
    errors = []
    for error in exc.errors():
        loc = list(error.get("loc", []))
        field = next((str(part) for part in reversed(loc) if isinstance(part, str) and part != "body"), None)
        if error.get("type") == "link":
            field = "contact_id"
        label = FIELD_LABELS.get(field or "", "This field")
        template = PLAIN_MESSAGES.get(error.get("type", ""))
        msg = template.format(label=label) if template else error.get("msg", "Not valid")
        if field is None and not template and error.get("type") != "link":
            msg = "The request could not be read"
        errors.append({"loc": loc, "field": field, "msg": msg, "type": error.get("type")})
    return JSONResponse(status_code=422, content={"detail": errors})
