"""Alembic reads our models and applies table changes to the database."""

from alembic import context

import app.models  # noqa: F401  (registers every table)
from app.database.session import Base, engine

if context.is_offline_mode():
    raise SystemExit("Offline migrations are not supported. Set DATABASE_URL and run online.")

with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata, compare_type=True)
    with context.begin_transaction():
        context.run_migrations()
