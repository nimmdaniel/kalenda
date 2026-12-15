"""Create and cancel bookings. Creating a booking also creates the Google Calendar event."""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Annotated
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.booking import Booking, EventType, WaitlistEntry
from db.models.trainer import Trainer
from env.gcal import env as gcal_env
from env.stripe import env as stripe_env
from env.video import env as video_env

from api import calendar as cal
from api import espocrm, mail, payments, roundrobin
from api.availability_windows import slot_inside
from api.ics import booking_uid, build_ics
from . import ws as booking_ws
from ._session import get_session

router = APIRouter()

_BOOKING_LOCK_KEY = int.from_bytes(b"kalenda", "big")


def _mail_when(moment: datetime) -> str:
    return moment.astimezone(ZoneInfo(gcal_env.gcal_timezone)).strftime("%d.%m.%Y %H:%M")


async def _follow_up_offer(session: AsyncSession, event_type: EventType) -> tuple[str, str]:
    """Quiet next-offer line for a free booking. Empty when there is no active target."""
    if event_type.price_cents:
        return "", ""
    slug = (event_type.follow_up_slug or "").strip()
    if not slug:
        return "", ""
    other = (
        await session.execute(select(EventType).where(EventType.slug == slug, EventType.active.is_(True)))
    ).scalar_one_or_none()
    if other is None:
        return "", ""
    label = f"{other.title}, {other.duration_minutes} Minuten"
    if other.price_cents:
        euros = other.price_cents / 100
        label = f"{label}, {euros:.0f} €" if other.price_cents % 100 == 0 else f"{label}, {euros:.2f} €"
    base = stripe_env.app_base_url.rstrip("/")
    path = f"/daniel/{other.slug}"
    return label, f"{base}{path}" if base else path


def _booking_ics(booking: Booking, title: str, location: str, description: str) -> str:
    base = stripe_env.app_base_url.rstrip("/")
    return build_ics(
        uid=booking_uid(str(booking.id)),
        summary=f"{title} — {booking.guest_name}",
        description=description,
        location=location or "",
        start=booking.start,
        end=booking.end,
        url=f"{base}/booking/{booking.cancel_token}" if base else None,
    )


class BookingCreate(BaseModel):
    event_type_slug: str
    start: datetime
    guest_name: str
    guest_email: EmailStr
    guest_phone: str | None = None
    notes: str = ""
    tz: str = "Europe/Vienna"  # guest IANA timezone, validated; windows stay in business tz
    answers: dict[str, str] = Field(default_factory=dict)  # intake answers, keyed by field key


class BookingPublic(BaseModel):
    id: str
    start: datetime
    end: datetime
    guest_name: str
    guest_email: str
    guest_phone: str | None = None
    guest_timezone: str = "Europe/Vienna"
    status: str
    cancel_token: str
    public_token: str = ""  # Epic 13: same as cancel_token for confirmation URLs
    event_type_slug: str = ""
    video_url: str | None = None
    payment_status: str = "none"
    checkout_url: str | None = None  # set for paid bookings: the guest pays via Stripe Checkout
    trainer_name: str | None = None  # epic #22: assigned trainer, if any


def _to_public(
    booking: Booking,
    checkout_url: str | None = None,
    trainer_name: str | None = None,
    event_type_slug: str = "",
) -> BookingPublic:
    return BookingPublic(
        id=str(booking.id),
        start=booking.start,
        end=booking.end,
        guest_name=booking.guest_name,
        guest_email=booking.guest_email,
        guest_phone=booking.guest_phone,
        guest_timezone=booking.guest_timezone,
        status=booking.status,
        cancel_token=booking.cancel_token,
        public_token=booking.cancel_token,
        event_type_slug=event_type_slug,
        video_url=booking.video_url,
        payment_status=booking.payment_status,
        checkout_url=checkout_url,
        trainer_name=trainer_name,
    )


async def _event_type_slug(session: AsyncSession, booking: Booking) -> str:
    et = (
        await session.execute(select(EventType).where(EventType.id == booking.event_type_id))
    ).scalar_one_or_none()
    return et.slug if et else ""


async def _trainer_name(session: AsyncSession, booking: Booking) -> str | None:
    if booking.trainer_id is None:
        return None
    trainer = (await session.execute(select(Trainer).where(Trainer.id == booking.trainer_id))).scalar_one_or_none()
    return trainer.name if trainer else None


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

    # The slot must fit a weekly window or a custom override, in the business timezone.
    # A closed override rejects the day.
    business_tz = ZoneInfo(gcal_env.gcal_timezone)
    local_start = start.astimezone(business_tz)
    local_end = end.astimezone(business_tz)
    if not slot_inside(event_type, local_start, local_end):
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

    # A price without Stripe is display-only (Daniel's appointments). It must not block the booking.
    # Serialize the availability check and calendar write across workers, including different
    # event types sharing one calendar. The DB releases this lock at commit or rollback.
    await session.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": _BOOKING_LOCK_KEY})

    # Round-robin (epic #22): pick the eligible trainer with the fewest bookings today; None in
    # solo setups (no trainers configured), which keeps the shared-calendar behavior.
    buffer = timedelta(minutes=event_type.buffer_minutes)
    trainer = await roundrobin.pick_trainer(session, event_type, start, end, buffer)

    if event_type.max_bookings_per_day is not None:
        day_start = local_start.replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day_start + timedelta(days=1)
        cap_query = select(Booking).where(
            Booking.status == "confirmed",
            Booking.start >= day_start,
            Booking.start < day_end,
        )
        # Per-trainer cap once a trainer is assigned; otherwise the event type's global cap.
        if trainer is not None:
            cap_query = cap_query.where(Booking.trainer_id == trainer.id)
        else:
            cap_query = cap_query.where(Booking.event_type_id == event_type.id)
        count = (await session.execute(cap_query)).scalars().all()
        if len(count) >= event_type.max_bookings_per_day:
            raise HTTPException(status_code=409, detail="daily booking limit reached for this event type")

    # Overlap check against confirmed bookings (with buffer): trainer-scoped when a trainer is
    # assigned (other trainers may book the same slot), global otherwise.
    overlap_query = select(Booking).where(
        Booking.status == "confirmed",
        Booking.start < end + buffer,
        Booking.end > start - buffer,
    )
    if trainer is not None:
        overlap_query = overlap_query.where(Booking.trainer_id == trainer.id)
    overlap = (await session.execute(overlap_query)).scalars().first()
    if overlap is not None:
        raise HTTPException(status_code=409, detail="slot already taken")

    try:
        busy = await cal.freebusy(start, end, trainer)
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
        guest_phone=(payload.guest_phone or "").strip() or None,
        guest_timezone=payload.tz,
        notes=payload.notes,
        answers=payload.answers,
        trainer_id=trainer.id if trainer else None,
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

    summary = f"{event_type.title} — {payload.guest_name}"
    if trainer is not None:
        summary = f"{summary} ({trainer.name})"
    try:
        booking.gcal_event_id, booking.video_url = await cal.create_event(
            summary=summary,
            description=description,
            start=start,
            end=end,
            guest_email=payload.guest_email,
            video_provider=provider,
            video_link=video_link,
            trainer=trainer,
        )
    except Exception:
        await session.rollback()
        raise HTTPException(status_code=502, detail="could not create calendar event")

    # Payment (epic #19): with Stripe, a price opens Checkout and holds the mail until paid.
    # Without Stripe the same price is only shown to the guest.
    checkout_url: str | None = None
    if event_type.price_cents and stripe_env.stripe_enabled:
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
        follow_title, follow_url = await _follow_up_offer(session, event_type)
        await mail.send_booking_mails(
            guest_name=booking.guest_name,
            guest_email=booking.guest_email,
            start_iso=_mail_when(booking.start),
            end_iso=_mail_when(booking.end),
            cancel_token=booking.cancel_token,
            cancelled=False,
            answers=payload.answers,
            video_url=booking.video_url,
            trainer_name=trainer.name if trainer else None,
            event_title=event_type.title,
            host_email=(trainer.email if trainer else ""),
            guest_phone=booking.guest_phone,
            notes=booking.notes,
            ics_body=_booking_ics(booking, event_type.title, event_type.location_text, description),
            follow_up_title=follow_title,
            follow_up_url=follow_url,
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
    # Live availability feed: wake subscribers of this event type so slots refresh.
    await booking_ws.publish_availability(event_type.slug)
    return _to_public(
        booking,
        checkout_url,
        trainer.name if trainer else None,
        event_type.slug,
    )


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
) -> dict[str, str | bool]:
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
    return _to_public(
        booking,
        trainer_name=await _trainer_name(session, booking),
        event_type_slug=await _event_type_slug(session, booking),
    )


async def cancel_booking_row(
    booking: Booking,
    session: AsyncSession,
    *,
    cancel_reason: str | None = None,
) -> None:
    """Cancel a booking: delete its calendar event, mark it, notify the guest.

    Shared by the public cancel-token endpoint and the admin cancel endpoint.
    """
    trainer = None
    if booking.trainer_id is not None:
        trainer = (await session.execute(select(Trainer).where(Trainer.id == booking.trainer_id))).scalar_one_or_none()
    event_type = (
        await session.execute(select(EventType).where(EventType.id == booking.event_type_id))
    ).scalar_one()
    if booking.gcal_event_id:
        try:
            await cal.delete_event(booking.gcal_event_id, trainer)
        except FileNotFoundError:
            pass
        except Exception:
            raise HTTPException(status_code=502, detail="could not delete calendar event")
    booking.status = "cancelled"
    booking.cancel_reason = (cancel_reason or "").strip() or None
    booking.cancelled_at = datetime.now(timezone.utc)
    await session.commit()
    await mail.send_booking_mails(
        guest_name=booking.guest_name,
        guest_email=booking.guest_email,
        start_iso=_mail_when(booking.start),
        end_iso=_mail_when(booking.end),
        cancel_token=booking.cancel_token,
        cancelled=True,
        answers=booking.answers,
        trainer_name=trainer.name if trainer else None,
        host_email=(trainer.email if trainer else ""),
        guest_phone=booking.guest_phone,
        notes=booking.notes,
        event_title=event_type.title,
    )
    # EspoCRM (epic #24): close the matching opportunity as lost.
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
    slug = await _event_type_slug(session, booking)
    if booking.status == "cancelled":
        return _to_public(
            booking,
            trainer_name=await _trainer_name(session, booking),
            event_type_slug=slug,
        )

    await cancel_booking_row(booking, session)
    return _to_public(
        booking,
        trainer_name=await _trainer_name(session, booking),
        event_type_slug=slug,
    )
