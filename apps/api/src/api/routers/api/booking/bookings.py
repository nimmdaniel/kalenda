"""Create and cancel bookings. Creating a booking also creates the Google Calendar event."""

import uuid
from datetime import datetime, time, timedelta, timezone
from typing import Annotated
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.booking import Booking, EventType, WaitlistEntry
from env.gcal import env as gcal_env
from env.stripe import env as stripe_env
from env.video import env as video_env

from api import calendar as cal
from api import espocrm, mail, payments
from ._session import get_session

router = APIRouter()


class BookingCreate(BaseModel):
    event_type_slug: str
    start: datetime
    guest_name: str
    guest_email: EmailStr
    notes: str = ""
    tz: str = "Europe/Vienna"  # guest IANA timezone, validated; windows stay in business tz
    answers: dict[str, str] = Field(default_factory=dict)  # intake answers, keyed by field key


class BookingPublic(BaseModel):
    id: str
    start: datetime
    end: datetime
    guest_name: str
    guest_email: str
    status: str
    cancel_token: str
    video_url: str | None = None
    payment_status: str = "none"
    checkout_url: str | None = None  # set for paid bookings: the guest pays via Stripe Checkout


def _to_public(booking: Booking, checkout_url: str | None = None) -> BookingPublic:
    return BookingPublic(
        id=str(booking.id),
        start=booking.start,
        end=booking.end,
        guest_name=booking.guest_name,
        guest_email=booking.guest_email,
        status=booking.status,
        cancel_token=booking.cancel_token,
        video_url=booking.video_url,
        payment_status=booking.payment_status,
        checkout_url=checkout_url,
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

    try:
        ZoneInfo(payload.tz)
    except (ZoneInfoNotFoundError, ValueError):
        raise HTTPException(status_code=422, detail=f"invalid timezone {payload.tz!r}")

    start = payload.start
    end = start + timedelta(minutes=event_type.duration_minutes)
    if end <= start:
        raise HTTPException(status_code=422, detail="slot end must be after start")

    # The slot must fit inside a weekly window of the event type, evaluated in the
    # business timezone (windows are defined there).
    business_tz = ZoneInfo(gcal_env.gcal_timezone)
    local_start = start.astimezone(business_tz)
    local_end = end.astimezone(business_tz)
    in_window = any(
        int(w["day"]) == local_start.weekday()
        and time.fromisoformat(w["start"]) <= local_start.time()
        and local_end.time() <= time.fromisoformat(w["end"])
        for w in event_type.weekly_windows
    )
    if not in_window:
        raise HTTPException(status_code=422, detail="slot is outside the event type's weekly windows")

    # Intake validation (epic #7): required fields must be answered; selects must pick an option.
    missing: list[str] = []
    invalid: list[str] = []
    for f in event_type.intake_fields:
        value = (payload.answers.get(f["key"]) or "").strip()
        if f.get("required") and not value:
            missing.append(f["key"])
        elif value and f.get("type") == "select" and f.get("options") and value not in f["options"]:
            invalid.append(f["key"])
    if missing or invalid:
        raise HTTPException(
            status_code=422,
            detail={"missing_required": missing, "invalid_options": invalid},
        )

    # Booking rules (epic #6): minimum lead time and per-day cap.
    earliest = datetime.now(timezone.utc) + timedelta(hours=event_type.min_lead_hours)
    if start < earliest:
        raise HTTPException(status_code=422, detail=f"slot is too soon; earliest bookable is {earliest.isoformat()}")
    if event_type.max_bookings_per_day is not None:
        day_start = local_start.replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day_start + timedelta(days=1)
        count = (
            await session.execute(
                select(Booking).where(
                    Booking.event_type_id == event_type.id,
                    Booking.status == "confirmed",
                    Booking.start >= day_start,
                    Booking.start < day_end,
                )
            )
        ).scalars().all()
        if len(count) >= event_type.max_bookings_per_day:
            raise HTTPException(status_code=409, detail="daily booking limit reached for this event type")

    # Overlap check against confirmed bookings (with buffer), then lock the event type row
    # so two concurrent bookings for the same slot cannot both pass the check.
    buffer = timedelta(minutes=event_type.buffer_minutes)
    overlap = (
        await session.execute(
            select(Booking).where(
                Booking.status == "confirmed",
                Booking.start < end + buffer,
                Booking.end > start - buffer,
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
        if start - buffer < slot.end and slot.start < end + buffer:
            raise HTTPException(status_code=409, detail="slot overlaps a calendar event")

    booking = Booking(
        event_type_id=event_type.id,
        start=start,
        end=end,
        guest_name=payload.guest_name,
        guest_email=payload.guest_email,
        notes=payload.notes,
        answers=payload.answers,
    )
    session.add(booking)
    await session.flush()

    description = payload.notes
    if payload.answers:
        answers_text = "\n".join(f"{k}: {v}" for k, v in payload.answers.items())
        description = f"{description}\n\nAngaben:\n{answers_text}".strip()

    # Video (epic #17): provider from env; meet/zoom need the gcal backend, with calcurse a
    # static link is used instead when one is configured.
    provider = video_env.video_provider
    if provider not in ("none", "meet", "zoom", "link"):
        provider = "none"
    video_link = event_type.video_link or video_env.default_video_link
    if provider in ("meet", "zoom") and cal_env.calendar_backend != "gcal":
        provider = "link" if video_link else "none"

    try:
        booking.gcal_event_id, booking.video_url = await cal.create_event(
            summary=f"{event_type.title} — {payload.guest_name}",
            description=description,
            start=start,
            end=end,
            guest_email=payload.guest_email,
            video_provider=provider,
            video_link=video_link,
        )
    except Exception:
        await session.rollback()
        raise HTTPException(status_code=502, detail="could not create calendar event")

    # Payment (epic #19): paid event types create a Stripe Checkout Session; the confirmation
    # mails are held back until the webhook marks the booking paid.
    checkout_url: str | None = None
    if event_type.price_cents:
        if not stripe_env.stripe_enabled:
            await session.rollback()
            raise HTTPException(status_code=503, detail="payments not configured (STRIPE_SECRET_KEY missing)")
        session_id, checkout_url = await payments.create_checkout_session(
            booking_id=str(booking.id),
            event_type_slug=event_type.slug,
            title=event_type.title,
            price_cents=event_type.price_cents,
            guest_email=payload.guest_email,
        )
        booking.payment_status = "pending"
        booking.stripe_session_id = session_id

    await session.commit()
    if checkout_url is None:
        await mail.send_booking_mails(
            guest_name=booking.guest_name,
            guest_email=booking.guest_email,
            start_iso=booking.start.isoformat(),
            end_iso=booking.end.isoformat(),
            cancel_token=booking.cancel_token,
            cancelled=False,
            answers=payload.answers,
            video_url=booking.video_url,
        )
    # EspoCRM (epic #24): best-effort sync of contact + opportunity; never fails the booking.
    await espocrm.sync_booking_created(
        guest_name=booking.guest_name,
        guest_email=booking.guest_email,
        event_title=event_type.title,
        start=booking.start,
        price_cents=event_type.price_cents if booking.payment_status == "paid" else None,
        notes=description,
    )
    return _to_public(booking, checkout_url)


class WaitlistCreate(BaseModel):
    event_type_slug: str
    guest_email: EmailStr
    guest_name: str = ""
    slot_date: str  # YYYY-MM-DD, in the calendar timezone


@router.post(
    "/waitlist",
    operation_id="join_waitlist",
    summary="Join the waitlist for an event type on a given day; notified by mail when a slot frees up",
    status_code=201,
)
async def join_waitlist(
    payload: WaitlistCreate,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> dict:
    result = await session.execute(
        select(EventType).where(EventType.slug == payload.event_type_slug, EventType.active.is_(True))
    )
    event_type = result.scalar_one_or_none()
    if event_type is None:
        raise HTTPException(status_code=404, detail=f"unknown event type {payload.event_type_slug!r}")
    try:
        datetime.strptime(payload.slot_date, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(status_code=422, detail="slot_date must be YYYY-MM-DD")
    existing = (
        await session.execute(
            select(WaitlistEntry).where(
                WaitlistEntry.event_type_id == event_type.id,
                WaitlistEntry.guest_email == payload.guest_email,
                WaitlistEntry.slot_date == payload.slot_date,
            )
        )
    ).scalar_one_or_none()
    if existing is not None:
        return {"id": str(existing.id), "already_on_list": True}
    entry = WaitlistEntry(
        event_type_id=event_type.id,
        guest_email=payload.guest_email,
        guest_name=payload.guest_name,
        slot_date=payload.slot_date,
    )
    session.add(entry)
    await session.commit()
    return {"id": str(entry.id), "already_on_list": False}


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


async def cancel_booking_row(booking: Booking, session: AsyncSession) -> None:
    """Cancel a booking: delete its calendar event, mark it, notify the guest.

    Shared by the public cancel-token endpoint and the admin cancel endpoint.
    """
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
        answers=booking.answers,
    )
    # EspoCRM (epic #24): close the matching opportunity as lost.
    event_type = (
        await session.execute(select(EventType).where(EventType.id == booking.event_type_id))
    ).scalar_one()
    await espocrm.sync_booking_cancelled(
        guest_email=booking.guest_email,
        event_title=event_type.title,
        start=booking.start,
    )
    # Waitlist (epic #21): notify everyone waiting for this event type on the freed day.
    business_tz = ZoneInfo(gcal_env.gcal_timezone)
    slot_date = booking.start.astimezone(business_tz).date().isoformat()
    waiting = (
        await session.execute(
            select(WaitlistEntry).where(
                WaitlistEntry.event_type_id == event_type.id,
                WaitlistEntry.slot_date == slot_date,
            )
        )
    ).scalars().all()
    booking_url = f"{stripe_env.app_base_url}/{event_type.slug}"
    for entry in waiting:
        await mail.send_waitlist_mail(
            guest_email=entry.guest_email,
            guest_name=entry.guest_name,
            event_title=event_type.title,
            slot_date=slot_date,
            booking_url=booking_url,
        )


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

    await cancel_booking_row(booking, session)
    return _to_public(booking)
