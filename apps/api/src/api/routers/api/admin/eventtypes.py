"""Admin CRUD for event types (slug, title, duration, buffer, weekly windows, active)."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.booking import EventType

from ..booking._session import get_session

router = APIRouter()


class WeeklyWindow(BaseModel):
    day: int = Field(ge=0, le=6, description="0 = Monday")
    start: str = Field(pattern=r"^\d{2}:\d{2}$")
    end: str = Field(pattern=r"^\d{2}:\d{2}$")


class OverrideWindow(BaseModel):
    start: str = Field(pattern=r"^\d{2}:\d{2}$")
    end: str = Field(pattern=r"^\d{2}:\d{2}$")


class DateOverride(BaseModel):
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    kind: str = Field(pattern="^(closed|custom)$")
    windows: list[OverrideWindow] = Field(default_factory=list)


class IntakeField(BaseModel):
    key: str
    label: str
    type: str = Field(default="text", pattern="^(text|textarea|select)$")
    required: bool = False
    options: list[str] = Field(default_factory=list)


class EventTypeIn(BaseModel):
    slug: str
    title: str
    description: str = ""
    duration_minutes: int = 60
    buffer_minutes: int = 0
    weekly_windows: list[WeeklyWindow] = Field(default_factory=list)
    date_overrides: list[DateOverride] = Field(default_factory=list)
    min_lead_hours: int = Field(default=0, ge=0)
    max_bookings_per_day: int | None = Field(default=None, ge=1)
    intake_fields: list[IntakeField] = Field(default_factory=list)
    video_link: str = ""
    location_kind: str = Field(default="video", pattern="^(video|phone|in_person)$")
    location_text: str = ""
    price_cents: int | None = Field(default=None, ge=0)  # epic #19: null/0 = free
    collect_guest_phone: bool = False
    # Epic #22: trainer ids eligible for this event type; empty = all active trainers (round-robin).
    assigned_trainer_ids: list[uuid.UUID] = Field(default_factory=list)
    active: bool = True
    follow_up_slug: str = ""


class EventTypeOut(EventTypeIn):
    id: uuid.UUID


@router.get("", operation_id="admin_list_event_types", summary="List all event types (incl. inactive)")
async def list_event_types(session: Annotated[AsyncSession, Depends(get_session)]) -> list[EventTypeOut]:
    result = await session.execute(select(EventType))
    return [EventTypeOut(id=et.id, **et.model_dump(exclude={"id", "created_at"})) for et in result.scalars()]


@router.post("", operation_id="admin_create_event_type", summary="Create an event type", status_code=201)
async def create_event_type(
    payload: EventTypeIn,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> EventTypeOut:
    existing = (await session.execute(select(EventType).where(EventType.slug == payload.slug))).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(status_code=409, detail=f"slug {payload.slug!r} already exists")
    et = EventType(
        slug=payload.slug,
        title=payload.title,
        description=payload.description,
        duration_minutes=payload.duration_minutes,
        buffer_minutes=payload.buffer_minutes,
        weekly_windows=[w.model_dump() for w in payload.weekly_windows],
        date_overrides=[item.model_dump() for item in payload.date_overrides],
        min_lead_hours=payload.min_lead_hours,
        max_bookings_per_day=payload.max_bookings_per_day,
        intake_fields=[f.model_dump() for f in payload.intake_fields],
        video_link=payload.video_link,
        location_kind=payload.location_kind,
        location_text=payload.location_text,
        price_cents=payload.price_cents,
        collect_guest_phone=payload.collect_guest_phone,
        assigned_trainer_ids=[str(t) for t in payload.assigned_trainer_ids],
        active=payload.active,
    )
    session.add(et)
    await session.commit()
    return EventTypeOut(id=et.id, **et.model_dump(exclude={"id", "created_at"}))


@router.patch("/{slug}", operation_id="admin_update_event_type", summary="Update an event type by slug")
async def update_event_type(
    slug: str,
    payload: EventTypeIn,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> EventTypeOut:
    result = await session.execute(select(EventType).where(EventType.slug == slug))
    et = result.scalar_one_or_none()
    if et is None:
        raise HTTPException(status_code=404, detail=f"unknown event type {slug!r}")
    for field, value in payload.model_dump(exclude={"slug"}).items():
        if field == "weekly_windows":
            value = [w.model_dump() for w in payload.weekly_windows]
        elif field == "date_overrides":
            value = [item.model_dump() for item in payload.date_overrides]
        elif field == "intake_fields":
            value = [f.model_dump() for f in payload.intake_fields]
        elif field == "assigned_trainer_ids":
            value = [str(t) for t in payload.assigned_trainer_ids]
        setattr(et, field, value)
    await session.commit()
    return EventTypeOut(id=et.id, **et.model_dump(exclude={"id", "created_at"}))
