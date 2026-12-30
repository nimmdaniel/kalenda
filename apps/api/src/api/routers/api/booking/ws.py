"""WebSocket feed for live slot availability.

Guests subscribe to `/ws/availability?slug=…` and receive the current slots immediately, then a
fresh list whenever a booking changes (see `bookings.py` → `publish_availability`) or after a
quiet interval, so calendars that change outside kalenda still show up.
"""

import asyncio
from datetime import date, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlmodel import select

from db import get_session_maker
from db.models.booking import EventType
from env.gcal import env as gcal_env
from .availability import compute_slots

router = APIRouter()

# slug -> subscriber queues; in-process, so one API instance serves its own subscribers.
_subscribers: dict[str, set[asyncio.Queue]] = {}

RESUBSCRIBE_SECONDS = 30


async def publish_availability(slug: str) -> None:
    """Wake all subscribers of an event type so they recompute and push fresh slots."""
    for queue in _subscribers.get(slug, set()):
        await queue.put(None)


@router.websocket("/ws/availability")
async def availability_ws(websocket: WebSocket, slug: str, tz: str | None = None) -> None:
    await websocket.accept()
    queue: asyncio.Queue = asyncio.Queue()
    _subscribers.setdefault(slug, set()).add(queue)
    try:
        async with get_session_maker()() as session:
            event_type = (
                await session.execute(select(EventType).where(EventType.slug == slug, EventType.active.is_(True)))
            ).scalar_one_or_none()
            if event_type is None:
                await websocket.send_json({"error": f"unknown event type {slug!r}"})
                return
            try:
                guest_tz = ZoneInfo(tz) if tz else ZoneInfo(gcal_env.gcal_timezone)
            except (ZoneInfoNotFoundError, ValueError):
                await websocket.send_json({"error": f"invalid timezone {tz!r}"})
                return

            while True:
                start_date = date.today()
                end_date = start_date + timedelta(days=14)
                slots = await compute_slots(session, event_type, start_date, end_date, guest_tz, None)
                await websocket.send_json({"slots": [s.model_dump(mode="json") for s in slots]})
                try:
                    await asyncio.wait_for(queue.get(), timeout=RESUBSCRIBE_SECONDS)
                except asyncio.TimeoutError:
                    pass
    except WebSocketDisconnect:
        pass
    finally:
        _subscribers.get(slug, set()).discard(queue)
