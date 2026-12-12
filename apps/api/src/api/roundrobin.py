"""Round-robin trainer selection (epic #22, multi-trainer / B2B).

Eligible trainers for an event type: all active trainers, narrowed by
``event_type.assigned_trainer_ids`` when that list is non-empty. Among the eligible trainers the
one with the fewest confirmed bookings today (business timezone) wins; ties break by fewest
bookings in the last 7 days, then by who was assigned longest ago, then by name — so the choice is
deterministic under concurrency. Trainers whose own calendar is busy for the slot are skipped.
"""

import uuid
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.booking import Booking, EventType
from db.models.trainer import Trainer
from env.gcal import env as gcal_env

from api import calendar as cal


async def eligible_trainers(session: AsyncSession, event_type: EventType) -> list[Trainer]:
    result = await session.execute(select(Trainer).where(Trainer.active.is_(True)))
    trainers = result.scalars().all()
    assigned = [str(t) for t in (event_type.assigned_trainer_ids or [])]
    if assigned:
        trainers = [t for t in trainers if str(t.id) in assigned]
    return trainers


async def pick_trainer(
    session: AsyncSession,
    event_type: EventType,
    start: datetime,
    end: datetime,
    buffer: timedelta,
) -> Trainer | None:
    """The round-robin trainer for a slot, or None in single-trainer setups (no trainers at all).

    Returns None without error when no trainer is eligible — the booking then falls back to the
    instance-wide calendar, preserving solo behavior. Raises 409 when eligible trainers exist but
    every one of them is busy in the slot (that must not silently land on the shared calendar).
    """
    trainers = await eligible_trainers(session, event_type)
    if not trainers:
        return None

    business_tz = ZoneInfo(gcal_env.gcal_timezone)
    now = datetime.now(timezone.utc)
    day_start = now.astimezone(business_tz).replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = day_start - timedelta(days=7)

    counts: dict[uuid.UUID, tuple[int, int, datetime | None]] = {}
    rows = (
        await session.execute(
            select(Booking).where(
                Booking.trainer_id.in_([t.id for t in trainers]),
                Booking.status == "confirmed",
                Booking.start >= week_start,
            )
        )
    ).scalars().all()
    for b in rows:
        today = 1 if b.start.astimezone(business_tz) >= day_start else 0
        c_today, c_week, last = counts.get(b.trainer_id, (0, 0, None))
        counts[b.trainer_id] = (c_today + today, c_week + 1, max(last, b.start) if last else b.start)

    def sort_key(t: Trainer) -> tuple:
        c_today, c_week, last = counts.get(t.id, (0, 0, None))
        # Never-assigned trainers sort first (None < any datetime via the inverted flag).
        return (c_today, c_week, last is not None, last or datetime.min.replace(tzinfo=timezone.utc), t.name)

    for trainer in sorted(trainers, key=sort_key):
        # Skip trainers whose own calendar already has something in the slot (with buffer).
        try:
            busy = await cal.freebusy(start, end, trainer)
        except Exception:
            continue  # a broken trainer calendar must not block the booking
        if any(start - buffer < s.end and s.start < end + buffer for s in busy):
            continue
        return trainer
    raise HTTPException(status_code=409, detail="all eligible trainers are busy in this slot")
