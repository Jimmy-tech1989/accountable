"""Database setup shared by every part of the app: SQLite or Postgres, whichever DATABASE_URL names."""

from collections.abc import Generator
from contextlib import contextmanager
from datetime import UTC, date, datetime
from functools import lru_cache
from pathlib import Path
from typing import Annotated
from zoneinfo import ZoneInfo, available_timezones

from alembic import command
from alembic.config import Config
from fastapi import Depends, Header, HTTPException
from sqlalchemy import URL, Connection, DateTime, Engine, MetaData, Table, create_engine, event, text
from sqlalchemy.types import TypeDecorator

from app.settings import database_url

MIGRATIONS = Path(__file__).parent / "migrations"

# Any number, as long as nothing else that locks this database uses it.
WRITER_LOCK = 7_263_001

metadata = MetaData()


class UtcDateTime(TypeDecorator):
    """A moment, stored in UTC and read back in UTC. SQLite keeps no offset, so it's added on reading."""

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("A stored time needs an offset")
        return value.astimezone(UTC)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def make_engine(url: URL) -> Engine:
    return _sqlite_engine(url) if url.get_backend_name() == "sqlite" else _postgres_engine(url)


def _sqlite_engine(url: URL) -> Engine:
    Path(url.database or "").parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(url)

    @event.listens_for(engine, "connect")
    def _on_connect(dbapi_conn, _record):
        # sqlite3 would begin a transaction only at the first change, and never for CREATE or DROP.
        # With this off, _on_begin begins every transaction, so all of it is kept or none of it.
        dbapi_conn.isolation_level = None
        # SQLite ignores ON DELETE rules unless this is set on each connection.
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.execute("PRAGMA busy_timeout = 5000")
        cursor.close()

    @event.listens_for(engine, "begin")
    def _on_begin(conn):
        conn.exec_driver_sql("BEGIN IMMEDIATE" if conn.get_execution_options().get("writes") else "BEGIN")

    return engine


def _postgres_engine(url: URL) -> Engine:
    engine = create_engine(
        url,
        # Supabase's pooler allows few connections, and drops idle ones, so each is tested before use.
        pool_size=5,
        max_overflow=0,
        pool_pre_ping=True,
        # Prepared statements belong to one connection, which a pooler may not give back to us.
        connect_args={"connect_timeout": 10, "prepare_threshold": None},
    )

    event.listen(engine, "begin", lock_out_other_writers)
    return engine


def lock_out_other_writers(conn: Connection) -> None:
    """The same one writer at a time as SQLite. Postgres lets go of the lock when the transaction ends."""
    if conn.get_execution_options().get("writes"):
        conn.exec_driver_sql(f"SELECT pg_advisory_xact_lock({WRITER_LOCK})")


@contextmanager
def writing(engine: Engine) -> Generator[Connection]:
    """A transaction that makes changes. It waits for any other writer before its first read,
    so what it reads can't change before it writes."""
    with engine.connect().execution_options(writes=True) as conn, conn.begin():
        yield conn


def insert_row(conn: Connection, table: Table, **values) -> int:
    """Add a row and return its id."""
    return conn.execute(table.insert().values(**values).returning(table.c.id)).scalar_one()


def migrate(conn: Connection) -> None:
    """Run the migrations this database hasn't had yet, inside the caller's transaction."""
    config = migrations_config()
    config.attributes["connection"] = conn
    command.upgrade(config, "head")


def migrate_from_nothing(conn: Connection) -> None:
    """Make every table. Alembic's note of what has run is cleared first, in case it outlived the tables."""
    conn.execute(text("DROP TABLE IF EXISTS alembic_version"))
    migrate(conn)


def migrations_config() -> Config:
    config = Config()
    # Alembic reads % as the start of a placeholder.
    config.set_main_option("script_location", str(MIGRATIONS).replace("%", "%%"))
    return config


_engine: Engine | None = None


def get_engine() -> Engine:
    """FastAPI dependency. Tests override it with an engine on a temporary file."""
    global _engine
    if _engine is None:
        _engine = make_engine(database_url())
    return _engine


def reset_engine() -> None:
    """Forget the cached engine, so the next call reads DATABASE_URL again."""
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = None


@lru_cache
def _known_time_zones() -> set[str]:
    return available_timezones()


def time_zone(x_time_zone: Annotated[str | None, Header()] = None) -> ZoneInfo:
    """R65: the browser's time zone, sent with each request. It's never guessed at."""
    if x_time_zone is None:
        raise _time_zone_error("The request has no time zone")
    if x_time_zone not in _known_time_zones():
        raise _time_zone_error("The request's time zone is not one the app knows")
    return ZoneInfo(x_time_zone)


def _time_zone_error(msg: str) -> HTTPException:
    problem = {"loc": ["header", "X-Time-Zone"], "field": "time_zone", "msg": msg, "type": "time_zone"}
    return HTTPException(422, detail=[problem])


# Routes take the time as a dependency so tests can fix it.
def now() -> datetime:
    return datetime.now(UTC).replace(microsecond=0)


def today(zone: Annotated[ZoneInfo, Depends(time_zone)], at: Annotated[datetime, Depends(now)]) -> date:
    """The user's own local date (R65)."""
    return at.astimezone(zone).date()


# What a route asks for.
Db = Annotated[Engine, Depends(get_engine)]
Today = Annotated[date, Depends(today)]
Now = Annotated[datetime, Depends(now)]
