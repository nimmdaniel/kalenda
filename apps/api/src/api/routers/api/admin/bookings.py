"""Admin view of bookings: list with filters, detail, cancel, no-show (Epic 14)."""

import base64
import json
import uuid
from datetime import date, datetime, time, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from api import mail
from api.booking_events import booking_cancelled

from db.models.booking import Booking, EventType
from db.models.trainer import Trainer
from env.gcal import env as gcal_env
from env.stripe import env as stripe_env

from ..booking._session import get_session
from ..booking.bookings import cancel_booking_row

router = APIRouter()

BucketStatus = Literal["upcoming", "past", "cancelled"]
DEFAULT_LIMIT = 50
MAX_LIMIT = 100


class AdminBooking(BaseModel):
    id: str
    event_type_slug: str
    event_type_title: str
    start: datetime
    end: datetime
    guest_name: str
    guest_email: str
    guest_phone: str | None = None
    guest_timezone: str = "Europe/Vienna"
    notes: str
    answers: dict
    status: str
    trainer_name: str | None = None
    video_url: str | None = None
    cancel_token: str | None = None
    cancel_reason: str | None = None
    cancelled_at: datetime | None = None
    created_at: datetime
    follow_up_prompt: bool = False
    follow_up_slug: str = ""
    follow_up_title: str = ""


class AdminBookingCounts(BaseModel):
    upcoming: int
    past: int
    cancelled: int


class AdminBookingList(BaseModel):
    items: list[AdminBooking]
    next_cursor: str | None = None
    counts: AdminBookingCounts | None = None


class AdminCancelBody(BaseModel):
    reason: str | None = Field(default=None, max_length=500)


def _encode_cursor(start: datetime, booking_id: uuid.UUID) -> str:
    payload = {"start": start.isoformat(), "id": str(booking_id)}
    return base64.urlsafe_b64encode(json.dumps(payload).encode()).decode()


def _decode_cursor(cursor: str) -> tuple[datetime, uuid.UUID]:
    try:
        raw = json.loads(base64.urlsafe_b64decode(cursor.encode()).decode())
        start = datetime.fromisoformat(raw["start"])
        if start.tzinfo is None:
            start = start.replace(tzinfo=timezone.utc)
        return start, uuid.UUID(raw["id"])
    except (ValueError, KeyError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=422, detail="invalid cursor") from exc


def _is_free(et: EventType) -> bool:
    return not et.price_cents


def _aware(moment: datetime) -> datetime:
    if moment.tzinfo is None:
        return moment.replace(tzinfo=timezone.utc)
    return moment


def _row_to_admin(
    b: Booking,
    et: EventType,
    trainer_names: dict[str, str],
    *,
    include_token: bool = False,
    follow: EventType | None = None,
    now: datetime | None = None,
) -> AdminBooking:
    prompt = False
    if (
        follow is not None
        and b.status == "confirmed"
        and _is_free(et)
        and now is not None
        and _aware(b.end) < now
    ):
        prompt = True
    return AdminBooking(
        id=str(b.id),
        event_type_slug=et.slug,
        event_type_title=et.title,
        start=b.start,
        end=b.end,
        guest_name=b.guest_name,
        guest_email=b.guest_email,
        guest_phone=b.guest_phone,
        guest_timezone=b.guest_timezone,
        notes=b.notes,
        answers=b.answers,
        status=b.status,
        trainer_name=trainer_names.get(str(b.trainer_id)) if b.trainer_id else None,
        video_url=b.video_url,
        cancel_token=b.cancel_token if include_token else None,
        cancel_reason=b.cancel_reason,
        cancelled_at=b.cancelled_at,
        created_at=b.created_at,
        follow_up_prompt=prompt,
        follow_up_slug=follow.slug if prompt and follow is not None else "",
        follow_up_title=follow.title if prompt and follow is not None else "",
    )


async def _count_bookings(session: AsyncSession, *where) -> int:
    q = select(func.count()).select_from(Booking).where(*where)
    return int((await session.execute(q)).scalar_one())


async def _bucket_counts(session: AsyncSession, now: datetime) -> AdminBookingCounts:
    return AdminBookingCounts(
        cancelled=await _count_bookings(session, Booking.status == "cancelled"),
        past=await _count_bookings(session, Booking.status != "cancelled", Booking.start < now),
        upcoming=await _count_bookings(session, Booking.status != "cancelled", Booking.start >= now),
    )


async def _trainer_map(session: AsyncSession, rows: list[tuple[Booking, EventType]]) -> dict[str, str]:
    trainer_ids = {b.trainer_id for b, _ in rows if b.trainer_id is not None}
    if not trainer_ids:
        return {}
    trainers = (await session.execute(select(Trainer).where(Trainer.id.in_(trainer_ids)))).scalars().all()
    return {str(t.id): t.name for t in trainers}


def _apply_bucket(query, bucket: BucketStatus, now: datetime):
    if bucket == "cancelled":
        return query.where(Booking.status == "cancelled")
    if bucket == "past":
        return query.where(Booking.status != "cancelled", Booking.start < now)
    # upcoming
    return query.where(Booking.status != "cancelled", Booking.start >= now)


@router.get("", operation_id="admin_list_bookings", summary="List bookings with filters and cursor pagination")
async def list_bookings(
    session: Annotated[AsyncSession, Depends(get_session)],
    status: str | None = None,
    q: str | None = None,
    event_type: str | None = Query(default=None, alias="eventType"),
    event_type_slug: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    from_: date | None = Query(default=None, alias="from"),
    to: date | None = None,
    cursor: str | None = None,
    limit: int = Query(default=DEFAULT_LIMIT, ge=1, le=MAX_LIMIT),
) -> AdminBookingList:
    now = datetime.now(timezone.utc)
    slug_filter = event_type or event_type_slug
    range_from = date_from or from_
    range_to = date_to or to

    query = select(Booking, EventType).join(EventType, Booking.event_type_id == EventType.id)

    bucket: BucketStatus | None = None
    if status in ("upcoming", "past", "cancelled"):
        bucket = status  # type: ignore[assignment]
        query = _apply_bucket(query, bucket, now)
    elif status:
        query = query.where(Booking.status == status)

    if slug_filter:
        query = query.where(EventType.slug == slug_filter)
    if range_from:
        query = query.where(Booking.start >= datetime.combine(range_from, time.min, tzinfo=timezone.utc))
    if range_to:
        query = query.where(
            Booking.start < datetime.combine(range_to + timedelta(days=1), time.min, tzinfo=timezone.utc)
        )
    if q and q.strip():
        needle = f"%{q.strip()}%"
        query = query.where(
            or_(Booking.guest_name.ilike(needle), Booking.guest_email.ilike(needle)),
        )

    ascending = bucket == "upcoming"
    if cursor:
        cur_start, cur_id = _decode_cursor(cursor)
        if ascending:
            query = query.where(
                or_(Booking.start > cur_start, (Booking.start == cur_start) & (Booking.id > cur_id)),
            )
        else:
            query = query.where(
                or_(Booking.start < cur_start, (Booking.start == cur_start) & (Booking.id < cur_id)),
            )

    order_cols = (
        (Booking.start.asc(), Booking.id.asc())
        if ascending
        else (Booking.start.desc(), Booking.id.desc())
    )
    query = query.order_by(*order_cols).limit(limit + 1)

    rows = list((await session.execute(query)).all())
    has_more = len(rows) > limit
    page = rows[:limit]
    trainer_names = await _trainer_map(session, page)
    follow_by_slug = await _follow_map(session, [et for _, et in page])
    if gcal_env.follow_up_host_mail:
        await _prompt_host_mails(session, now)

    items = [
        _row_to_admin(
            b,
            et,
            trainer_names,
            follow=follow_by_slug.get((et.follow_up_slug or "").strip()),
            now=now,
        )
        for b, et in page
    ]
    next_cursor = None
    if has_more and page:
        last_b, _ = page[-1]
        next_cursor = _encode_cursor(last_b.start, last_b.id)

    counts = None
    if cursor is None:
        counts = await _bucket_counts(session, now)
    return AdminBookingList(items=items, next_cursor=next_cursor, counts=counts)


@router.get(
    "/{booking_id}",
    operation_id="admin_get_booking",
    summary="Booking detail for the host admin UI",
)
async def get_booking(
    booking_id: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminBooking:
    booking = await _get_booking(session, booking_id)
    et = (await session.execute(select(EventType).where(EventType.id == booking.event_type_id))).scalar_one()
    trainer_names = await _trainer_map(session, [(booking, et)])
    follow_by_slug = await _follow_map(session, [et])
    now = datetime.now(timezone.utc)
    return _row_to_admin(
        booking,
        et,
        trainer_names,
        include_token=True,
        follow=follow_by_slug.get((et.follow_up_slug or "").strip()),
        now=now,
    )


async def _follow_map(session: AsyncSession, event_types: list[EventType]) -> dict[str, EventType]:
    slugs = {(et.follow_up_slug or "").strip() for et in event_types if (et.follow_up_slug or "").strip()}
    if not slugs:
        return {}
    rows = (
        await session.execute(select(EventType).where(EventType.slug.in_(slugs), EventType.active.is_(True)))
    ).scalars().all()
    return {row.slug: row for row in rows}


async def _prompt_host_mails(session: AsyncSession, now: datetime) -> None:
    """One host mail per past free booking. Guests are not written."""
    rows = (
        await session.execute(
            select(Booking, EventType)
            .join(EventType, Booking.event_type_id == EventType.id)
            .where(
                Booking.status == "confirmed",
                Booking.end < now,
                or_(EventType.price_cents.is_(None), EventType.price_cents == 0),
                EventType.follow_up_slug != "",
            )
            .order_by(Booking.end.desc())
            .limit(30)
        )
    ).all()
    slugs = {(et.follow_up_slug or "").strip() for _, et in rows}
    targets = {}
    if slugs:
        targets = {
            row.slug: row
            for row in (
                await session.execute(select(EventType).where(EventType.slug.in_(slugs), EventType.active.is_(True)))
            ).scalars().all()
        }
    changed = False
    base = stripe_env.app_base_url.rstrip("/")
    for booking, event_type in rows:
        sent = dict(booking.reminder_sent or {})
        if sent.get("follow_up_host"):
            continue
        target = targets.get((event_type.follow_up_slug or "").strip())
        if target is None:
            continue
        path = f"/daniel/{target.slug}"
        url = f"{base}{path}" if base else path
        label = f"{target.title}, {target.duration_minutes} Minuten"
        if target.price_cents:
            label = f"{label}, {target.price_cents / 100:.0f} €"
        when = _aware(booking.start).astimezone(timezone.utc).strftime("%d.%m.%Y %H:%M UTC")
        await mail.send_follow_up_host_mail(
            guest_name=booking.guest_name,
            guest_email=booking.guest_email,
            event_title=event_type.title,
            when=when,
            follow_up_title=label,
            follow_up_url=url,
        )
        sent["follow_up_host"] = now.isoformat()
        booking.reminder_sent = sent
        changed = True
    if changed:
        await session.commit()


async def _get_booking(session: AsyncSession, booking_id: str) -> Booking:
    try:
        pk = uuid.UUID(booking_id)
    except ValueError:
        raise HTTPException(status_code=422, detail=f"invalid booking id {booking_id!r}")
    booking = (await session.execute(select(Booking).where(Booking.id == pk))).scalar_one_or_none()
    if booking is None:
        raise HTTPException(status_code=404, detail="booking not found")
    return booking


@router.post("/{booking_id}/cancel", operation_id="admin_cancel_booking", summary="Cancel a booking by id")
async def admin_cancel_booking(
    booking_id: str,
    session: Annotated[AsyncSession, Depends(get_session)],
    body: AdminCancelBody | None = None,
) -> AdminBooking:
    booking = await _get_booking(session, booking_id)
    et = (await session.execute(select(EventType).where(EventType.id == booking.event_type_id))).scalar_one()
    reason = body.reason if body else None
    if booking.status != "cancelled":
        await cancel_booking_row(booking, session, cancel_reason=reason)
        booking_cancelled(
            booking_id=str(booking.id),
            event_type_slug=et.slug,
            guest_email=booking.guest_email,
            reason=reason,
        )
    return _row_to_admin(booking, et, await _trainer_map(session, [(booking, et)]), include_token=True)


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
    return _row_to_admin(booking, et, await _trainer_map(session, [(booking, et)]))