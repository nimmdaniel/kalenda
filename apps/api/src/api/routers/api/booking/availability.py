"""Slot computation: weekly windows minus calendar busy times minus existing bookings.

Booking rules (epic #6) applied here: buffer between slots and busy times, and minimum
lead time before a slot can be booked.
"""

import uuid
from datetime import date, datetime, time, timedelta, timezone
from typing import Annotated
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.booking import Booking, EventType, Pageview
from db.models.trainer import Trainer
from env.gcal import env as gcal_env

from api import calendar as cal
from ._session import get_session

router = APIRouter()


class Slot(BaseModel):
    start: datetime
    end: datetime


def _overlaps(a_start: datetime, a_end: datetime, b_start: datetime, b_end: datetime) -> bool:
    return a_start < b_end and b_start < a_end


@router.get(
    "",
    operation_id="get_availability",
    summary="Free bookable slots for an event type between two dates",
)
async def get_availability(
    session: Annotated[AsyncSession, Depends(get_session)],
    slug: str = Query(..., description="Event type slug"),
    start_date: date = Query(default_factory=date.today),
    end_date: date | None = Query(default=None, description="Defaults to start_date + 14 days"),
    tz: str | None = Query(default=None, description="Guest IANA timezone; slots are returned in this tz"),
    trainer_id: str | None = Query(default=None, description="Restrict slots to one trainer's calendar (epic #22)"),
) -> list[Slot]:
    if end_date is None:
        end_date = start_date + timedelta(days=14)
    if end_date < start_date:
        raise HTTPException(status_code=422, detail="end_date must not be before start_date")

    try:
        guest_tz = ZoneInfo(tz) if tz else ZoneInfo(gcal_env.gcal_timezone)
    except (ZoneInfoNotFoundError, ValueError):
        raise HTTPException(status_code=422, detail=f"invalid timezone {tz!r}")

    result = await session.execute(select(EventType).where(EventType.slug == slug, EventType.active.is_(True)))
    event_type = result.scalar_one_or_none()
    if event_type is None:
        raise HTTPException(status_code=404, detail=f"unknown event type {slug!r}")

    # Analytics (epic #20): count each availability lookup for the conversion rate.
    session.add(Pageview(kind="availability_view", event_type_id=event_type.id))

    trainer = await _resolve_trainer(session, event_type, trainer_id)

    slots = await compute_slots(session, event_type, start_date, end_date, guest_tz, trainer)
    await session.commit()
    return slots


async def _resolve_trainer(
    session: AsyncSession, event_type: EventType, trainer_id: str | None
) -> Trainer | None:
    """Epic #22: optionally restrict to a single trainer (their calendar + their bookings only)."""
    if not trainer_id:
        return None
    try:
        tid = uuid.UUID(trainer_id)
    except ValueError:
        raise HTTPException(status_code=422, detail=f"invalid trainer_id {trainer_id!r}")
    trainer = (await session.execute(select(Trainer).where(Trainer.id == tid, Trainer.active.is_(True)))).scalar_one_or_none()
    if trainer is None:
        raise HTTPException(status_code=404, detail=f"unknown trainer {trainer_id!r}")
    assigned = [str(t) for t in (event_type.assigned_trainer_ids or [])]
    if assigned and str(trainer.id) not in assigned:
        raise HTTPException(status_code=422, detail="trainer is not eligible for this event type")
    return trainer


async def compute_slots(
    session: AsyncSession,
    event_type: EventType,
    start_date: date,
    end_date: date,
    guest_tz: ZoneInfo,
    trainer: Trainer | None,
) -> list[Slot]:
    """Free bookable slots between start_date and end_date, in the guest's timezone."""
    tz = ZoneInfo(gcal_env.gcal_timezone)
    utc = ZoneInfo("UTC")
    day_start = datetime.combine(start_date, time.min, tzinfo=tz).astimezone(utc)
    range_end = datetime.combine(end_date + timedelta(days=1), time.min, tzinfo=tz).astimezone(utc)

    try:
        busy = await cal.freebusy(day_start, range_end, trainer)
    except Exception:
        raise HTTPException(status_code=502, detail="calendar unavailable")

    booking_query = select(Booking).where(
        Booking.status == "confirmed", Booking.start < range_end, Booking.end > day_start
    )
    if trainer is not None:
        booking_query = booking_query.where(Booking.trainer_id == trainer.id)
    booking_rows = (await session.execute(booking_query)).scalars().all()
    busy_intervals = [(b.start, b.end) for b in busy] + [(b.start, b.end) for b in booking_rows]

    duration = timedelta(minutes=event_type.duration_minutes)
    step = timedelta(minutes=gcal_env.booking_slot_step_minutes)
    buffer = timedelta(minutes=event_type.buffer_minutes)
    earliest = datetime.now(timezone.utc) + timedelta(hours=event_type.min_lead_hours)
    windows_by_day: dict[int, list[tuple[time, time]]] = {}
    for window in event_type.weekly_windows:
        windows_by_day.setdefault(int(window["day"]), []).append(
            (time.fromisoformat(window["start"]), time.fromisoformat(window["end"]))
        )

    slots: list[Slot] = []
    day = start_date
    while day <= end_date:
        for window_start, window_end in windows_by_day.get(day.weekday(), []):
            slot_start = datetime.combine(day, window_start, tzinfo=tz)
            window_end_dt = datetime.combine(day, window_end, tzinfo=tz)
            while slot_start + duration <= window_end_dt:
                slot_end = slot_start + duration
                slot_start_utc = slot_start.astimezone(utc)
                slot_end_utc = slot_end.astimezone(utc)
                if slot_start_utc < earliest:
                    slot_start += step
                    continue
                if not any(
                    _overlaps(slot_start_utc - buffer, slot_end_utc + buffer, b_start, b_end)
                    for b_start, b_end in busy_intervals
                ):
                    # Return slots in the guest's timezone; windows stay in the business tz.
                    slots.append(Slot(start=slot_start.astimezone(guest_tz), end=slot_end.astimezone(guest_tz)))
                slot_start += step
        day += timedelta(days=1)
    return slots
