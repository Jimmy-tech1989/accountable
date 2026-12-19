"""The FastAPI app. Each part of the app (the CRM for now) mounts its routes under /api."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import Connection, Engine, inspect

from app import people, search
from app.crm import activities, contacts, dashboard, deals, organizations
from app.crm.schemas import FIELD_LABELS
from app.db import get_engine, metadata, migrate, migrate_from_nothing, time_zone, writing
from app.seed import fill
from app.settings import ROOT, check_settings

BUILT_FRONTEND = ROOT / "frontend" / "dist"


class OutdatedDatabase(Exception):
    """The database has our tables, but from before migrations."""


def start_database(engine: Engine) -> None:
    """R3: bring the database up to date, and fill a new one with the sample data.

    It's one transaction that waits for any other start, so it's all done or none of it.
    """
    with writing(engine) as conn:
        if _is_new(conn):
            migrate_from_nothing(conn)
            fill(conn)
        else:
            migrate(conn)


def _is_new(conn: Connection) -> bool:
    """New means it has none of Accountable's tables."""
    existing = set(inspect(conn).get_table_names())
    if not existing & set(metadata.tables):
        return True
    if "alembic_version" not in existing:
        raise OutdatedDatabase(
            "This database is from before migrations and can't be brought up to date. "
            "Run `npm run seed` to replace it with fresh sample data"
        )
    return False


@asynccontextmanager
async def lifespan(_app: FastAPI):
    check_settings()
    start_database(get_engine())
    yield


# The documentation pages are off, because they would be open to anyone (R55).
app = FastAPI(title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def require_sign_in(request: Request, call_next):
    """R55: nothing under /api is reached without signing in.

    It's checked here and not on each route, so a route added later can't forget it, and so
    nothing is read from the body of a request that will be refused.
    """
    path = request.scope["path"]
    if path == "/api" or path.startswith("/api/"):
        try:
            # In a thread, because it may have to fetch Supabase's keys.
            request.state.person = await run_in_threadpool(people.check_sign_in, request.headers.get("Authorization"))
        except HTTPException as refused:
            return JSONResponse({"detail": refused.detail}, refused.status_code, refused.headers)
    response = await call_next(request)
    if not path.startswith("/assets/"):
        # Built files in assets have a new name for each version. Anything else is checked again on
        # each visit, or a browser could keep an old page that asks for files that are gone.
        response.headers.setdefault("Cache-Control", "no-cache")
    return response


# Every route in here also needs the browser's time zone (R65).
api = APIRouter(prefix="/api", dependencies=[Depends(time_zone)])
for part in (people, organizations, contacts, deals, activities, dashboard, search):
    api.include_router(part.router)
app.include_router(api)


@app.get("/health")
async def health() -> dict:
    return {"ok": True}


def serve_frontend(to: FastAPI, folder: Path) -> None:
    """Serve the built frontend, if there is one, with every page address opening the app.

    FastAPI tries these files only when no route matches, and gives the app's page only to a
    browser opening an address, so an unknown /api address or a missing script is still a 404.
    """
    if folder.is_dir():
        to.frontend("/", directory=folder)


serve_frontend(app, BUILT_FRONTEND)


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
