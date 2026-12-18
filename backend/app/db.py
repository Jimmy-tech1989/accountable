"""Database setup shared by every part of the app.

The database path comes from ACCOUNTABLE_DB (default data/accountable.db).
A relative path is taken from the repo root, so the backend and the seed
command find the same file whichever folder they run from.
"""

import os
from collections.abc import Generator
from contextlib import contextmanager
from datetime import date, datetime
from pathlib import Path
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Connection, Engine, MetaData, Table, create_engine, event

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = "data/accountable.db"

metadata = MetaData()


def db_path() -> Path:
    path = Path(os.environ.get("ACCOUNTABLE_DB", DEFAULT_DB))
    return path if path.is_absolute() else ROOT / path


def make_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")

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


@contextmanager
def writing(engine: Engine) -> Generator[Connection]:
    """A transaction that makes changes. It waits for any other writer before its first read,
    so what it reads can't change before it writes."""
    with engine.connect().execution_options(writes=True) as conn, conn.begin():
        yield conn


def insert_row(conn: Connection, table: Table, **values) -> int:
    """Add a row and return its id."""
    return conn.execute(table.insert().values(**values).returning(table.c.id)).scalar_one()


_engine: Engine | None = None


def get_engine() -> Engine:
    """FastAPI dependency. Tests override it with an engine on a temporary file."""
    global _engine
    if _engine is None:
        _engine = make_engine(db_path())
    return _engine


def reset_engine() -> None:
    """Forget the cached engine, so the next call reads ACCOUNTABLE_DB again."""
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = None


# "Today" is the computer's local date (spec concern 10). Routes take these as
# dependencies so tests can fix the date.
def today() -> date:
    return date.today()


def now() -> datetime:
    return datetime.now().replace(microsecond=0)


# What a route asks for.
Db = Annotated[Engine, Depends(get_engine)]
Today = Annotated[date, Depends(today)]
Now = Annotated[datetime, Depends(now)]
