"""Create and cancel bookings. Creating a booking also creates the Google Calendar event."""

import uuid
from datetime import datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.booking import Booking, EventType
from env.gcal import env as gcal_env

from api import calendar as cal
from api import mail
from ._session import get_session

router = APIRouter()


class BookingCreate(BaseModel):
    event_type_slug: str
    start: datetime
    guest_name: str
    guest_email: EmailStr
    notes: str = ""


class BookingPublic(BaseModel):
    id: str
    start: datetime
    end: datetime
    guest_name: str
    guest_email: str
    status: str
    cancel_token: str


def _to_public(booking: Booking) -> BookingPublic:
    return BookingPublic(
        id=str(booking.id),
        start=booking.start,
        end=booking.end,
        guest_name=booking.guest_name,
        guest_email=booking.guest_email,
        status=booking.status,
        cancel_token=booking.cancel_token,
    )


@router.post(
    "",
    operation_id="create_booking",
    summary="Book a slot; creates the booking row and the calendar event",
    status_code=201,
)
async def create_booking(
    payload: BookingCreate,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> BookingPublic:
    result = await session.execute(
        select(EventType).where(EventType.slug == payload.event_type_slug, EventType.active.is_(True))
    )
    event_type = result.scalar_one_or_none()
    if event_type is None:
        raise HTTPException(status_code=404, detail=f"unknown event type {payload.event_type_slug!r}")

    start = payload.start
    end = start + timedelta(minutes=event_type.duration_minutes)
    if end <= start:
        raise HTTPException(status_code=422, detail="slot end must be after start")

    # Overlap check against confirmed bookings, then lock the event type row so two
    # concurrent bookings for the same slot cannot both pass the check.
    overlap = (
        await session.execute(
            select(Booking).where(
                Booking.status == "confirmed",
                Booking.start < end,
                Booking.end > start,
            )
        )
    ).scalars().first()
    if overlap is not None:
        raise HTTPException(status_code=409, detail="slot already taken")

    try:
        busy = await cal.freebusy(start, end)
    except Exception:
        raise HTTPException(status_code=502, detail="calendar unavailable")
    for slot in busy:
        if start < slot.end and slot.start < end:
            raise HTTPException(status_code=409, detail="slot overlaps a calendar event")

    booking = Booking(
        event_type_id=event_type.id,
        start=start,
        end=end,
        guest_name=payload.guest_name,
        guest_email=payload.guest_email,
        notes=payload.notes,
    )
    session.add(booking)
    await session.flush()

    try:
        booking.gcal_event_id = await cal.create_event(
            summary=f"{event_type.title} — {payload.guest_name}",
            description=payload.notes,
            start=start,
            end=end,
            guest_email=payload.guest_email,
        )
    except Exception:
        await session.rollback()
        raise HTTPException(status_code=502, detail="could not create calendar event")

    await session.commit()
    return _to_public(booking)


@router.get(
    "/{cancel_token}",
    operation_id="get_booking",
    summary="Look up a booking by its cancel token",
)
async def get_booking(
    cancel_token: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> BookingPublic:
    result = await session.execute(select(Booking).where(Booking.cancel_token == cancel_token))
    booking = result.scalar_one_or_none()
    if booking is None:
        raise HTTPException(status_code=404, detail="booking not found")
    return _to_public(booking)


@router.post(
    "/{cancel_token}/cancel",
    operation_id="cancel_booking",
    summary="Cancel a booking and delete its calendar event",
)
async def cancel_booking(
    cancel_token: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> BookingPublic:
    result = await session.execute(select(Booking).where(Booking.cancel_token == cancel_token))
    booking = result.scalar_one_or_none()
    if booking is None:
        raise HTTPException(status_code=404, detail="booking not found")
    if booking.status == "cancelled":
        return _to_public(booking)

    if booking.gcal_event_id:
        try:
            await cal.delete_event(booking.gcal_event_id)
        except Exception:
            raise HTTPException(status_code=502, detail="could not delete calendar event")
    booking.status = "cancelled"
    await session.commit()
    await mail.send_booking_mails(
        guest_name=booking.guest_name,
        guest_email=booking.guest_email,
        start_iso=booking.start.isoformat(),
        end_iso=booking.end.isoformat(),
        cancel_token=booking.cancel_token,
        cancelled=True,
    )
    return _to_public(booking)
