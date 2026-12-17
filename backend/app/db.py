"""Async SQLAlchemy engine / session setup."""

import json
from collections.abc import AsyncIterator
from datetime import UTC, datetime

from fastapi import Request
from sqlalchemy import DateTime, event
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.types import TypeDecorator


def utcnow() -> datetime:
    return datetime.now(UTC)


class UTCDateTime(TypeDecorator[datetime]):
    """Stores naive UTC in the database and always returns timezone-aware UTC datetimes.

    SQLite has no timezone support, so without this the API would emit naive timestamps.
    """

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            value = value.replace(tzinfo=UTC)
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)


class Base(DeclarativeBase):
    pass


def _json_serializer(value: object) -> str:
    # Keep non-ASCII characters readable so LIKE matching on keywords works for e.g. Polish text.
    return json.dumps(value, ensure_ascii=False)


def _unicode_lower(value: object) -> str | None:
    return None if value is None else str(value).lower()


def create_engine(database_url: str) -> AsyncEngine:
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
    return async_sessionmaker(engine, expire_on_commit=False)


async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    """FastAPI dependency yielding a session bound to the app's engine."""
    sessionmaker: async_sessionmaker[AsyncSession] = request.app.state.sessionmaker
    async with sessionmaker() as session:
        yield session
