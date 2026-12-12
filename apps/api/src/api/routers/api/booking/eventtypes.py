"""Public listing of the bookable event types."""

from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.booking import EventType

from ._session import get_session

router = APIRouter()


class EventTypePublic(BaseModel):
    id: str
    slug: str
    title: str
    description: str
    duration_minutes: int
    buffer_minutes: int


@router.get(
    "",
    operation_id="list_event_types",
    summary="List the active bookable event types",
)
async def list_event_types(session: Annotated[AsyncSession, Depends(get_session)]) -> list[EventTypePublic]:
    result = await session.execute(select(EventType).where(EventType.active.is_(True)))
    return [
        EventTypePublic(
            id=str(et.id),
            slug=et.slug,
            title=et.title,
            description=et.description,
            duration_minutes=et.duration_minutes,
            buffer_minutes=et.buffer_minutes,
        )
        for et in result.scalars()
    ]
