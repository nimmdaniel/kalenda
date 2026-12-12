"""Shared DB session dependency for the booking routers (private module, never a route)."""

from collections.abc import AsyncGenerator

from db import get_session_maker
from sqlalchemy.ext.asyncio import AsyncSession


async def get_session() -> AsyncGenerator[AsyncSession]:
    async with get_session_maker()() as session:
        yield session
