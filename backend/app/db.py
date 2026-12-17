"""Async SQLAlchemy engine / session setup.

Contains the base class of the ORM models, the UTC datetime column type, and the factories
for the engine and sessions. `app.main` creates both once at startup; endpoints receive a
session through `get_session` (see `SessionDep` in `app.deps`).
"""

import json
from collections.abc import AsyncIterator
from datetime import UTC, datetime

from fastapi import Request
from sqlalchemy import DateTime, event
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.types import TypeDecorator


def utcnow() -> datetime:
    """Current timezone-aware UTC time, used for all `created_at` / `updated_at` values."""
    return datetime.now(UTC)


class UTCDateTime(TypeDecorator[datetime]):
    """Stores naive UTC in the database and always returns timezone-aware UTC datetimes.

    SQLite has no timezone support, so without this the API would emit naive timestamps.
    """

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect) -> datetime | None:
        """Python -> database: convert to UTC and drop the timezone (naive input is taken as UTC)."""
        if value is None:
            return None
        if value.tzinfo is None:
            value = value.replace(tzinfo=UTC)
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect) -> datetime | None:
        """Database -> Python: put the UTC timezone back."""
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)


# Parent of all ORM models; `Base.metadata` is what `create_all` builds the tables from.
class Base(DeclarativeBase):
    pass


def _json_serializer(value: object) -> str:
    # Keep non-ASCII characters readable so LIKE matching on keywords works for e.g. Polish text.
    return json.dumps(value, ensure_ascii=False)


def _unicode_lower(value: object) -> str | None:
    return None if value is None else str(value).lower()


def create_engine(database_url: str) -> AsyncEngine:
    """Create the engine; each SQLite connection gets foreign keys and a Unicode-aware lower()."""
    engine = create_async_engine(database_url, json_serializer=_json_serializer)

    if engine.dialect.name == "sqlite":

        @event.listens_for(engine.sync_engine, "connect")
        def _configure_sqlite_connection(dbapi_connection, _connection_record) -> None:
            # `ilike()` compiles to lower(x) LIKE lower(y), and SQLite's own lower() only knows
            # ASCII: without this "żółw" does not match "Żółw".
            dbapi_connection.create_function("lower", 1, _unicode_lower, deterministic=True)
            # Needed for ON DELETE CASCADE on association tables.
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return engine


def create_sessionmaker(engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    """Session factory. `expire_on_commit=False` keeps objects readable after a commit; otherwise
    reading an attribute would trigger an implicit reload, which async sessions do not allow.
    """
    return async_sessionmaker(engine, expire_on_commit=False)


async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    """FastAPI dependency yielding a session bound to the app's engine."""
    sessionmaker: async_sessionmaker[AsyncSession] = request.app.state.sessionmaker
    async with sessionmaker() as session:
        yield session
