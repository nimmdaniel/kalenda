"""Slot computation: weekly windows minus Google Calendar busy times minus existing bookings."""

from datetime import date, datetime, time, timedelta
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.booking import Booking, EventType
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
) -> list[Slot]:
    if end_date is None:
        end_date = start_date + timedelta(days=14)
    if end_date < start_date:
        raise HTTPException(status_code=422, detail="end_date must not be before start_date")

    result = await session.execute(select(EventType).where(EventType.slug == slug, EventType.active.is_(True)))
    event_type = result.scalar_one_or_none()
    if event_type is None:
        raise HTTPException(status_code=404, detail=f"unknown event type {slug!r}")

    tz = ZoneInfo(gcal_env.gcal_timezone)
    utc = ZoneInfo("UTC")
    day_start = datetime.combine(start_date, time.min, tzinfo=tz).astimezone(utc)
    range_end = datetime.combine(end_date + timedelta(days=1), time.min, tzinfo=tz).astimezone(utc)

    try:
        busy = await cal.freebusy(day_start, range_end)
    except Exception:
        raise HTTPException(status_code=502, detail="calendar unavailable")

    booking_rows = (
        await session.execute(
            select(Booking).where(Booking.status == "confirmed", Booking.start < range_end, Booking.end > day_start)
        )
    ).scalars().all()
    busy_intervals = [(b.start, b.end) for b in busy] + [(b.start, b.end) for b in booking_rows]

    duration = timedelta(minutes=event_type.duration_minutes)
    step = timedelta(minutes=gcal_env.booking_slot_step_minutes)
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
                if not any(
                    _overlaps(slot_start.astimezone(utc), slot_end.astimezone(utc), b_start, b_end)
                    for b_start, b_end in busy_intervals
                ):
                    slots.append(Slot(start=slot_start, end=slot_end))
                slot_start += step
        day += timedelta(days=1)
    return slots
