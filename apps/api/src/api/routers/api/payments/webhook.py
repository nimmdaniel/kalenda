"""Stripe webhook (epic #19): ``checkout.session.completed`` marks the booking paid and sends
the confirmation mails that were held back at booking time. ``checkout.session.expired`` marks it
expired. The raw body is verified against the ``Stripe-Signature`` header before anything runs.
"""

import logging
import uuid
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.booking import Booking, EventType

from db.models.trainer import Trainer

from api import calendar, mail, payments
from ..booking._session import get_session

logger = logging.getLogger(__name__)

router = APIRouter()


@router.post("", operation_id="stripe_webhook", summary="Stripe webhook: mark bookings paid/expired")
async def stripe_webhook(
    request: Request,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> dict[str, str]:
    payload = await request.body()
    event = payments.verify_webhook_signature(payload, request.headers.get("Stripe-Signature", ""))
    event_type = event.get("type", "")
    obj = (event.get("data") or {}).get("object") or {}

    if event_type == "checkout.session.completed":
        booking_id = (obj.get("metadata") or {}).get("booking_id")
        try:
            pk = uuid.UUID(booking_id or "")
        except ValueError:
            raise HTTPException(status_code=400, detail="webhook event has no booking_id")
        booking = (await session.execute(select(Booking).where(Booking.id == pk).with_for_update())).scalar_one_or_none()
        if booking is None:
            raise HTTPException(status_code=404, detail="booking not found")
        if booking.payment_status == "pending" and booking.status == "confirmed":  # idempotent: Stripe retries webhooks
            event_type = (
                await session.execute(
                    select(EventType).where(EventType.id == booking.event_type_id)
                )
            ).scalar_one_or_none()
            booking.payment_status = "paid"
            booking.stripe_payment_intent = obj.get("payment_intent")
            session.add(booking)
            await session.commit()
            await mail.send_booking_mails(
                guest_name=booking.guest_name,
                guest_email=booking.guest_email,
                start_iso=booking.start.isoformat(),
                end_iso=booking.end.isoformat(),
                cancel_token=booking.cancel_token,
                cancelled=False,
                answers=booking.answers,
                video_url=booking.video_url,
                event_title=event_type.title if event_type else "Termin",
                booking_id=str(booking.id),
            )
        return {"received": "paid"}

    if event_type == "checkout.session.expired":
        session_id = obj.get("id")
        if not session_id:
            raise HTTPException(status_code=400, detail="missing checkout session id")
        booking = (
            await session.execute(select(Booking).where(Booking.stripe_session_id == session_id).with_for_update())
        ).scalar_one_or_none()
        if booking is not None and booking.payment_status == "pending":
            if booking.status == "confirmed":
                trainer = await session.get(Trainer, booking.trainer_id) if booking.trainer_id else None
                if booking.gcal_event_id:
                    await calendar.delete_event(booking.gcal_event_id, trainer)
                booking.status = "cancelled"
                booking.cancelled_at = datetime.now(timezone.utc)
                booking.cancel_reason = "Checkout expired"
            booking.payment_status = "expired"
            session.add(booking)
            await session.commit()
        return {"received": "expired"}

    logger.info("ignoring stripe event %s", event_type)
    return {"received": "ignored"}
