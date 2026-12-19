"""Alembic runs this for every migration command.

The app hands over its own connection, so the migrations are part of its transaction. With no
connection, Alembic only writes out the SQL, which is how the tests check the Postgres version.
"""

from alembic import context

connection = context.config.attributes.get("connection")
if connection is None:
    context.configure(dialect_name="postgresql", literal_binds=True)
else:
    context.configure(connection=connection)

with context.begin_transaction():
    context.run_migrations()
