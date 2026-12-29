"""Load and upsert the singleton instance branding row."""

from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.host_branding import HostBranding


async def get_instance_branding(session: AsyncSession) -> HostBranding | None:
    result = await session.execute(
        select(HostBranding).where(HostBranding.trainer_id.is_(None))
    )
    return result.scalar_one_or_none()


async def upsert_instance_branding(session: AsyncSession, fields: dict) -> HostBranding:
    row = await get_instance_branding(session)
    now = datetime.now(timezone.utc)
    if row is None:
        row = HostBranding(trainer_id=None, updated_at=now, **fields)
        session.add(row)
    else:
        for key, value in fields.items():
            setattr(row, key, value)
        row.updated_at = now
    await session.commit()
    await session.refresh(row)
    return row