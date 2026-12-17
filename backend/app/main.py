"""The FastAPI app. Each part of the app (the CRM for now) mounts its routes under /api."""

from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.crm import activities, contacts, dashboard, deals, organizations
from app.crm.schemas import FIELD_LABELS
from app.db import db_path, get_engine, metadata


def start_database() -> None:
    """R3: a new database file is created and filled with the sample data. An existing one is left alone."""
    from app.seed import seed

    is_new = not db_path().exists()
    engine = get_engine()
    metadata.create_all(engine)
    if is_new:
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
