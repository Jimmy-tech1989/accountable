"""Database setup shared by every part of the app.

The database path comes from ACCOUNTABLE_DB (default data/accountable.db).
A relative path is taken from the repo root, so the backend and the seed
command find the same file whichever folder they run from.
"""

import os
from datetime import date, datetime
from pathlib import Path

from sqlalchemy import Engine, MetaData, create_engine, event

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
        # SQLite ignores ON DELETE rules unless this is set on each connection.
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.execute("PRAGMA busy_timeout = 5000")
        cursor.close()

    return engine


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
