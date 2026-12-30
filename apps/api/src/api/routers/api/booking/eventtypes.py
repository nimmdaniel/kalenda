"""Public listing of the bookable event types."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.booking import EventType

from api.branding_public import BrandingPublic, branding_to_public, guest_location_fields
from api.host_branding_repo import get_instance_branding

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
    location_kind: str = "video"
    location_label: str = ""
    video_hint: str = ""
    follow_up_slug: str = ""
    follow_up_title: str = ""
    branding: BrandingPublic


def _to_public(
    et: EventType,
    branding: BrandingPublic,
    *,
    follow_up_title: str = "",
) -> EventTypePublic:
    loc_label, video_hint = guest_location_fields(et)
    slug = (et.follow_up_slug or "").strip()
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
        location_kind=(et.location_kind or "video"),
        location_label=loc_label,
        video_hint=video_hint,
        follow_up_slug=slug,
        follow_up_title=follow_up_title if slug else "",
        branding=branding,
    )


async def _follow_up_title(session: AsyncSession, et: EventType) -> str:
    slug = (et.follow_up_slug or "").strip()
    if not slug:
        return ""
    fu = (
        await session.execute(select(EventType).where(EventType.slug == slug, EventType.active.is_(True)))
    ).scalar_one_or_none()
    return fu.title if fu else ""


async def _branding_for(session: AsyncSession) -> BrandingPublic:
    return branding_to_public(await get_instance_branding(session))


@router.get(
    "",
    operation_id="list_event_types",
    summary="List the active bookable event types",
)
async def list_event_types(session: Annotated[AsyncSession, Depends(get_session)]) -> list[EventTypePublic]:
    branding = await _branding_for(session)
    result = await session.execute(select(EventType).where(EventType.active.is_(True)))
    out: list[EventTypePublic] = []
    for et in result.scalars():
        fu_title = await _follow_up_title(session, et)
        out.append(_to_public(et, branding, follow_up_title=fu_title))
    return out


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
    branding = await _branding_for(session)
    fu_title = await _follow_up_title(session, et)
    return _to_public(et, branding, follow_up_title=fu_title)
