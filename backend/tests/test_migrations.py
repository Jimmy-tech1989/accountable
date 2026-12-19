"""Concern 12: the migrations, on SQLite and as the SQL they would send to Postgres."""

import io

import pytest
from alembic import command
from sqlalchemy import Connection, create_engine, inspect, select, text
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateTable

from app.crm.tables import organizations
from app.db import get_engine, make_engine, metadata, migrate, migrations_config, writing
from app.main import OutdatedDatabase, start_database
from app.seed import seed
from app.settings import database_url

EVERY_TABLE = {*metadata.tables, "alembic_version"}


def one_line(sql: str) -> str:
    return " ".join(sql.split())


@pytest.fixture(scope="module")
def postgres_sql() -> str:
    config = migrations_config()
    config.output_buffer = io.StringIO()
    command.upgrade(config, "head", sql=True)
    return one_line(config.output_buffer.getvalue())


def table_sql(conn: Connection) -> dict[str, str]:
    """How SQLite says each table was made, checks and delete rules included."""
    rows = conn.execute(text("SELECT name, sql FROM sqlite_master WHERE type = 'table'"))
    return {name: one_line(sql) for name, sql in rows if name != "alembic_version"}


def test_migrating_gives_exactly_the_tables_in_the_code(tmp_path):
    from_code = create_engine(f"sqlite:///{tmp_path / 'code.db'}")
    metadata.create_all(from_code)
    with writing(get_engine()) as conn:
        migrate(conn)
        migrated = table_sql(conn)
    with from_code.connect() as conn:
        assert migrated == table_sql(conn)
    from_code.dispose()


def test_postgres_gets_the_tables_in_the_code(postgres_sql):
    for table in metadata.tables.values():
        assert one_line(str(CreateTable(table).compile(dialect=postgresql.dialect()))) in postgres_sql
    assert postgres_sql.count("CREATE TABLE") == len(EVERY_TABLE)


def test_postgres_has_row_level_security_on_every_table(postgres_sql):
    for table in EVERY_TABLE:
        created = postgres_sql.index(f"CREATE TABLE {table} ")
        assert created < postgres_sql.index(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def test_migrating_again_changes_nothing():
    start_database(get_engine())
    with writing(get_engine()) as conn:
        before = table_sql(conn)
        migrate(conn)
        assert table_sql(conn) == before


def broken(conn):
    """A migration that gets partway."""
    conn.execute(text("CREATE TABLE half_done (id INTEGER)"))
    migrate(conn)
    raise RuntimeError("Broken migration")


def test_a_failed_first_migration_leaves_nothing_behind(monkeypatch):
    monkeypatch.setattr("app.main.migrate_from_nothing", broken)
    with pytest.raises(RuntimeError):
        start_database(get_engine())
    assert inspect(get_engine()).get_table_names() == []


def test_a_failed_later_migration_changes_nothing(monkeypatch):
    start_database(get_engine())
    before = inspect(get_engine()).get_table_names()
    monkeypatch.setattr("app.main.migrate", broken)
    with pytest.raises(RuntimeError):
        start_database(get_engine())
    assert inspect(get_engine()).get_table_names() == before


def test_a_database_that_lost_its_tables_counts_as_new():
    start_database(get_engine())
    with writing(get_engine()) as conn:
        metadata.drop_all(conn)
    start_database(get_engine())
    with get_engine().connect() as conn:
        assert conn.execute(organizations.select()).first()


@pytest.fixture
def old_database():
    """A file from before migrations: the same table names, without who added what."""
    engine = make_engine(database_url())
    with engine.begin() as conn:
        conn.execute(text("CREATE TABLE organizations (id INTEGER PRIMARY KEY, name TEXT NOT NULL)"))
        conn.execute(
            text(
                "CREATE TABLE contacts (id INTEGER PRIMARY KEY, name TEXT NOT NULL, "
                "organization_id INTEGER REFERENCES organizations (id) ON DELETE SET NULL)"
            )
        )
        conn.execute(text("INSERT INTO organizations (name) VALUES ('Old')"))
        conn.execute(text("INSERT INTO contacts (name, organization_id) VALUES ('Ada', 1)"))
    yield engine
    engine.dispose()


def test_a_file_from_before_migrations_is_refused_and_kept(old_database):
    with pytest.raises(OutdatedDatabase, match="npm run seed"):
        start_database(old_database)
    with old_database.connect() as conn:
        assert conn.execute(text("SELECT name FROM organizations")).scalars().all() == ["Old"]


def test_the_seed_replaces_a_file_from_before_migrations(old_database):
    seed(old_database)
    start_database(old_database)
    with old_database.connect() as conn:
        names = conn.execute(select(organizations.c.name)).scalars().all()
    assert names and "Old" not in names
