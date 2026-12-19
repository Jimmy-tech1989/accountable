"""The settings, read from environment variables. `docs/specs/running.md` lists them.

No message here repeats a setting's value, because DATABASE_URL holds a password.
"""

import os
from pathlib import Path

from sqlalchemy import URL, make_url
from sqlalchemy.exc import ArgumentError

ROOT = Path(__file__).resolve().parents[2]
REQUIRED = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")


class SettingsError(Exception):
    """A setting is missing or can't be used."""


def check_settings() -> None:
    """R1: the app doesn't start without all of its settings, and says which are missing."""
    _require(*REQUIRED)
    database_url()
    supabase_url()


def database_url() -> URL:
    """The database's address, in the form SQLAlchemy needs."""
    _require("DATABASE_URL")
    text = os.environ["DATABASE_URL"].strip()
    try:
        url = make_url(text)
    except (ArgumentError, ValueError):
        # `from None`, because the original error can quote part of the password.
        raise SettingsError("DATABASE_URL is not a database address that can be read") from None
    if url.drivername == "sqlite":
        return _sqlite_url(url)
    if url.drivername in ("postgresql", "postgres", "postgresql+psycopg"):
        return _postgres_url(url, text)
    raise SettingsError("DATABASE_URL must start with postgresql:// or sqlite:///")


def describe_database(url: URL) -> str:
    """Says which database it is, by host and name, without the password."""
    if url.drivername == "sqlite":
        return f"the SQLite file {url.database}"
    return f"the database {url.database} on {url.host}"


def supabase_url() -> str:
    _require("SUPABASE_URL")
    url = os.environ["SUPABASE_URL"].strip().rstrip("/")
    if not url.startswith(("https://", "http://")):
        raise SettingsError("SUPABASE_URL must start with https://")
    return url


def _require(*names: str) -> None:
    missing = [name for name in names if not os.environ.get(name, "").strip()]
    if missing:
        raise SettingsError(f"Missing settings: {', '.join(missing)}. docs/specs/running.md says what they are")


def _sqlite_url(url: URL) -> URL:
    if url.database in (None, "", ":memory:"):
        raise SettingsError("DATABASE_URL must name a SQLite file, such as sqlite:///data/accountable.db")
    # A relative path starts at the repo root, whichever folder the command runs from.
    return url.set(database=str(ROOT / url.database))


def _postgres_url(url: URL, text: str) -> URL:
    # An unescaped @ would put the end of the password into the host, where messages show it.
    if text.count("@") > 1:
        raise SettingsError("The password in DATABASE_URL has an @ in it. Write it as %40")
    if not url.host or not url.database:
        raise SettingsError("DATABASE_URL must have a host and a database name")
    return url.set(drivername="postgresql+psycopg")
