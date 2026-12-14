"""Public listing of the bookable event types."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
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
    intake_fields: list[dict] = []
    price_cents: int | None = None  # epic #19: null/0 = free
    collect_guest_phone: bool = False
    video_link: str = ""


def _to_public(et: EventType) -> EventTypePublic:
    return EventTypePublic(
        id=str(et.id),
        slug=et.slug,
        title=et.title,
        description=et.description,
        duration_minutes=et.duration_minutes,
        buffer_minutes=et.buffer_minutes,
        intake_fields=et.intake_fields or [],
        price_cents=et.price_cents,
        collect_guest_phone=et.collect_guest_phone,
        video_link=et.video_link or "",
    )


@router.get(
    "",
    operation_id="list_event_types",
    summary="List the active bookable event types",
)
async def list_event_types(session: Annotated[AsyncSession, Depends(get_session)]) -> list[EventTypePublic]:
    result = await session.execute(select(EventType).where(EventType.active.is_(True)))
    return [_to_public(et) for et in result.scalars()]


@router.get(
    "/{slug}",
    operation_id="get_event_type",
    summary="One active event type by slug, incl. intake fields",
)
async def get_event_type(
    slug: str, session: Annotated[AsyncSession, Depends(get_session)]
) -> EventTypePublic:
    result = await session.execute(select(EventType).where(EventType.slug == slug, EventType.active.is_(True)))
    et = result.scalar_one_or_none()
    if et is None:
        raise HTTPException(status_code=404, detail=f"unknown event type {slug!r}")
    return _to_public(et)
