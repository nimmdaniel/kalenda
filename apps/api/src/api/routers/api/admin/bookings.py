"""Admin view of bookings: list with filters, cancel, mark no-show (epic #23, sub-issue #33)."""

import uuid
from datetime import date, datetime, time, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.booking import Booking, EventType
from db.models.trainer import Trainer

from ..booking._session import get_session
from ..booking.bookings import cancel_booking_row

router = APIRouter()


class AdminBooking(BaseModel):
    id: str
    event_type_slug: str
    event_type_title: str
    start: datetime
    end: datetime
    guest_name: str
    guest_email: str
    notes: str
    answers: dict
    status: str
    trainer_name: str | None = None
    created_at: datetime


@router.get("", operation_id="admin_list_bookings", summary="List all bookings, filterable by status/date/event type")
async def list_bookings(
    session: Annotated[AsyncSession, Depends(get_session)],
    status: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    event_type_slug: str | None = None,
) -> list[AdminBooking]:
    query = select(Booking, EventType).join(EventType, Booking.event_type_id == EventType.id)
    if status:
        query = query.where(Booking.status == status)
    if event_type_slug:
        query = query.where(EventType.slug == event_type_slug)
    if date_from:
        query = query.where(Booking.start >= datetime.combine(date_from, time.min, tzinfo=timezone.utc))
    if date_to:
        query = query.where(Booking.start < datetime.combine(date_to + timedelta(days=1), time.min, tzinfo=timezone.utc))
    query = query.order_by(Booking.start.desc())
    rows = (await session.execute(query)).all()
    trainer_names: dict[str, str] = {}
    trainer_ids = {b.trainer_id for b, _ in rows if b.trainer_id is not None}
    if trainer_ids:
        trainers = (await session.execute(select(Trainer).where(Trainer.id.in_(trainer_ids)))).scalars().all()
        trainer_names = {str(t.id): t.name for t in trainers}
    return [
        AdminBooking(
            id=str(b.id),
            event_type_slug=et.slug,
            event_type_title=et.title,
            start=b.start,
            end=b.end,
            guest_name=b.guest_name,
            trainer_name=trainer_names.get(str(b.trainer_id)) if b.trainer_id else None,
            guest_email=b.guest_email,
            notes=b.notes,
            answers=b.answers,
            status=b.status,
            created_at=b.created_at,
        )
        for b, et in rows
    ]


async def _get_booking(session: AsyncSession, booking_id: str) -> Booking:
    try:
        pk = uuid.UUID(booking_id)
    except ValueError:
        raise HTTPException(status_code=422, detail=f"invalid booking id {booking_id!r}")
    booking = (await session.execute(select(Booking).where(Booking.id == pk))).scalar_one_or_none()
    if booking is None:
        raise HTTPException(status_code=404, detail="booking not found")
    return booking


@router.post("/{booking_id}/cancel", operation_id="admin_cancel_booking", summary="Cancel a booking by id (deletes calendar event, mails the guest)")
async def admin_cancel_booking(
    booking_id: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminBooking:
    booking = await _get_booking(session, booking_id)
    if booking.status != "cancelled":
        await cancel_booking_row(booking, session)
    et = (await session.execute(select(EventType).where(EventType.id == booking.event_type_id))).scalar_one()
    return AdminBooking(
        id=str(booking.id),
        event_type_slug=et.slug,
        event_type_title=et.title,
        start=booking.start,
        end=booking.end,
        guest_name=booking.guest_name,
        guest_email=booking.guest_email,
        notes=booking.notes,
        answers=booking.answers,
        status=booking.status,
        created_at=booking.created_at,
    )


@router.post("/{booking_id}/no-show", operation_id="admin_mark_no_show", summary="Mark a confirmed booking as no-show")
async def admin_mark_no_show(
    booking_id: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminBooking:
    booking = await _get_booking(session, booking_id)
    if booking.status == "cancelled":
        raise HTTPException(status_code=409, detail="cancelled bookings cannot be marked no-show")
    booking.status = "no_show"
    await session.commit()
    et = (await session.execute(select(EventType).where(EventType.id == booking.event_type_id))).scalar_one()
    return AdminBooking(
        id=str(booking.id),
        event_type_slug=et.slug,
        event_type_title=et.title,
        start=booking.start,
        end=booking.end,
        guest_name=booking.guest_name,
        guest_email=booking.guest_email,
        notes=booking.notes,
        answers=booking.answers,
        status=booking.status,
        created_at=booking.created_at,
    )
