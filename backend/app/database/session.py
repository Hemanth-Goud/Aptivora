"""Database connection. Every request gets its own session."""

from datetime import UTC, datetime

from sqlalchemy import DateTime, create_engine, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

from app.core.config import get_settings

# pool_pre_ping checks a connection before using it. Free databases such as Neon
# go to sleep when idle, which silently closes old connections.
# prepare_threshold=None keeps psycopg compatible with hosted connection poolers.
engine = create_engine(
    get_settings().sqlalchemy_url,
    pool_pre_ping=True,
    pool_recycle=280,
    connect_args={"prepare_threshold": None},
)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


class TimestampMixin:
    """Adds created_at and updated_at to a table."""

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


def utc_now() -> datetime:
    return datetime.now(UTC)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
