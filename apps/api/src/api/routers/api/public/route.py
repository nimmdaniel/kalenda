"""Public booking create + confirmation lookup + ICS (Epic 13)."""

from __future__ import annotations

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import PlainTextResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from api import booking_events, ics as ics_util
from api.booking_schema import GuestBookingFields
from api.rate_limit import check_rate_limit
from db.models.booking import Booking, EventType
from env.stripe import env as stripe_env

from api.routers.api.booking.bookings import BookingCreate, BookingPublic, create_booking
from api.routers.api.booking._session import get_session

router = APIRouter()


class PublicBookingCreateBody(GuestBookingFields):
    start: datetime
    answers: dict[str, str] = {}


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"


@router.post(
    "/event-types/{slug}/bookings",
    operation_id="public_create_booking",
    summary="Book a slot for an event type (guest form)",
    status_code=201,
)
async def public_create_booking(
    slug: str,
    payload: PublicBookingCreateBody,
    request: Request,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> BookingPublic:
    if payload.website.strip():
        raise HTTPException(status_code=422, detail="invalid submission")
    if not check_rate_limit(_client_ip(request)):
        raise HTTPException(status_code=429, detail="too many booking attempts; try again shortly")

    result = await session.execute(
        select(EventType).where(EventType.slug == slug, EventType.active.is_(True))
    )
    event_type = result.scalar_one_or_none()
    if event_type is None:
        raise HTTPException(status_code=404, detail=f"unknown event type {slug!r}")

    if event_type.collect_guest_phone and not (payload.guest_phone or "").strip():
        raise HTTPException(
            status_code=422,
            detail={"field_errors": {"guest_phone": "Telefonnummer ist erforderlich."}},
        )

    internal = BookingCreate(
        event_type_slug=slug,
        start=payload.start,
        guest_name=payload.guest_name,
        guest_email=payload.guest_email,
        guest_phone=payload.guest_phone,
        notes=payload.guest_note,
        tz=payload.tz,
        answers=payload.answers,
    )
    booking_public = await create_booking(internal, session)
    booking_events.booking_created(
        booking_id=booking_public.id,
        event_type_slug=slug,
        guest_email=booking_public.guest_email,
        start_iso=booking_public.start.isoformat(),
    )
    return booking_public


@router.get(
    "/bookings/{public_token}",
    operation_id="public_get_booking",
    summary="Confirmation page data by public token",
)
async def public_get_booking(
    public_token: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> BookingPublic:
    from api.routers.api.booking.bookings import get_booking as get_by_token

    return await get_by_token(public_token, session)


@router.get(
    "/bookings/{public_token}/ics",
    operation_id="public_booking_ics",
    summary="Download calendar invite (.ics)",
    response_class=PlainTextResponse,
)
async def public_booking_ics(
    public_token: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PlainTextResponse:
    result = await session.execute(select(Booking).where(Booking.cancel_token == public_token))
    booking = result.scalar_one_or_none()
    if booking is None or booking.status != "confirmed":
        raise HTTPException(status_code=404, detail="booking not found")

    et = (
        await session.execute(select(EventType).where(EventType.id == booking.event_type_id))
    ).scalar_one_or_none()
    title = et.title if et else "Termin"
    location = booking.video_url or ""
    if not location and et:
        location = et.location_text if et.location_kind == "in_person" else et.video_link
    description = booking.notes or ""
    if booking.video_url:
        description = f"{description}\n\nVideo: {booking.video_url}".strip()

    body = ics_util.build_ics(
        uid=ics_util.booking_uid(str(booking.id)),
        summary=f"{title} — {booking.guest_name}",
        description=description,
        location=location,
        start=booking.start,
        end=booking.end,
        url=f"{stripe_env.app_base_url.rstrip('/')}/t/{public_token}",
    )
    filename = f"kalenda-{public_token[:8]}.ics"
    return PlainTextResponse(
        content=body,
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

