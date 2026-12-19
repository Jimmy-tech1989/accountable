"""R1, R4: the settings, and never showing the database password."""

import traceback

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.main import app
from app.settings import ROOT, SettingsError, check_settings, database_url, describe_database, supabase_url

PASSWORD = "sw0rdfish"


@pytest.mark.parametrize("name", ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"])
@pytest.mark.parametrize("value", [None, "", "  "])
def test_a_missing_setting_is_named_and_the_app_does_not_start(monkeypatch, name, value):
    if value is None:
        monkeypatch.delenv(name)
    else:
        monkeypatch.setenv(name, value)
    with pytest.raises(SettingsError, match=f"Missing settings: {name}\\."), TestClient(app):
        pass


def test_all_missing_settings_are_named_together(monkeypatch):
    monkeypatch.delenv("DATABASE_URL")
    monkeypatch.delenv("SUPABASE_URL")
    with pytest.raises(SettingsError, match="DATABASE_URL, SUPABASE_URL"):
        check_settings()


@pytest.mark.parametrize("start", ["postgresql://", "postgres://", "postgresql+psycopg://"])
def test_a_postgres_address_uses_our_driver(monkeypatch, start):
    monkeypatch.setenv("DATABASE_URL", f"{start}postgres.abc:{PASSWORD}@pooler.example.com:5432/postgres")
    url = database_url()
    assert url.drivername == "postgresql+psycopg"
    assert (url.password, url.port) == (PASSWORD, 5432)
    assert describe_database(url) == "the database postgres on pooler.example.com"


def test_a_relative_sqlite_file_starts_at_the_repo_root(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite:///data/somewhere.db")
    assert database_url().database == str(ROOT / "data" / "somewhere.db")
    assert str(ROOT / "data" / "somewhere.db") in describe_database(database_url())


@pytest.mark.parametrize(
    "address",
    [
        f"postgresql://someone:{PASSWORD}",
        f"postgresql//someone:{PASSWORD}@host/db",
        f"postgresql://someone:a@{PASSWORD}@host/db",
        f"postgresql://someone:a@b/{PASSWORD}@host/db",
        f"postgresql://someone:{PASSWORD}@host",
        f"postgresql://someone:{PASSWORD}@/db",
        f"mysql://someone:{PASSWORD}@host/db",
        "sqlite://",
        "sqlite:///:memory:",
    ],
)
def test_a_bad_address_is_refused_without_showing_the_password(monkeypatch, address):
    monkeypatch.setenv("DATABASE_URL", address)
    with pytest.raises(SettingsError, match="DATABASE_URL") as refused:
        database_url()
    assert PASSWORD not in str(refused.value)
    assert refused.value.__suppress_context__ or refused.value.__context__ is None


def test_the_supabase_address(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://abc.supabase.co/")
    assert supabase_url() == "https://abc.supabase.co"
    monkeypatch.setenv("SUPABASE_URL", "abc.supabase.co")
    with pytest.raises(SettingsError, match="SUPABASE_URL"):
        check_settings()


def test_a_failed_connection_does_not_show_the_password(monkeypatch):
    """Port 1 on this computer, where nothing answers."""
    monkeypatch.setenv("DATABASE_URL", f"postgresql://someone:{PASSWORD}@127.0.0.1:1/accountable")
    with pytest.raises(OperationalError) as failed, TestClient(app):
        pass
    assert PASSWORD not in "".join(traceback.format_exception(failed.value))
