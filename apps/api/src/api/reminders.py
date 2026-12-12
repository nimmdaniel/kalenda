"""Reminder scanner (epic #18): mails guests X minutes before a confirmed booking.

Runs as an asyncio task started by the lifespan startup hook. Every ``reminder_poll_seconds`` it
looks for confirmed bookings whose start falls within ``[now + offset, now + offset + poll]`` for
each configured offset; de-duplication is the ``booking.reminder_sent`` JSON flag map, so a restart
or an overlapping run never mails twice.
"""

import asyncio
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db import get_session_maker
from db.models.booking import Booking
from env.reminders import env as reminders_env

from api import mail

logger = logging.getLogger(__name__)


async def scan_once() -> int:
    """One scan pass; returns how many reminder mails were sent."""
    now = datetime.now(timezone.utc)
    poll = timedelta(seconds=reminders_env.reminder_poll_seconds)
    sent = 0
    async with get_session_maker()() as session:
        for offset_min in reminders_env.offsets():
            window_start = now + timedelta(minutes=offset_min)
            window_end = window_start + poll
            result = await session.execute(
                select(Booking).where(
                    Booking.status == "confirmed",
                    Booking.payment_status != "pending",  # epic #19: no reminders before payment
                    Booking.start >= window_start,
                    Booking.start < window_end,
                )
            )
            for booking in result.scalars():
                key = str(offset_min)
                if booking.reminder_sent.get(key):
                    continue
                hours = max(1, round(offset_min / 60))
                await mail.send_reminder_mail(
                    guest_name=booking.guest_name,
                    guest_email=booking.guest_email,
                    start_iso=booking.start.isoformat(),
                    end_iso=booking.end.isoformat(),
                    hours_before=hours,
                    video_url=booking.video_url,
                )
                booking.reminder_sent = {**(booking.reminder_sent or {}), key: now.isoformat()}
                session.add(booking)
                sent += 1
        await session.commit()
    return sent


async def run_forever(stop: asyncio.Event) -> None:
    """Poll loop until ``stop`` is set; one immediate scan, then every poll interval."""
    while not stop.is_set():
        try:
            n = await scan_once()
            if n:
                logger.info("reminders sent", extra={"count": n})
        except Exception:
            logger.exception("reminder scan failed")
        try:
            await asyncio.wait_for(stop.wait(), timeout=reminders_env.reminder_poll_seconds)
        except asyncio.TimeoutError:
            pass
