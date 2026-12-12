"""Booking tables: the event types Daniel offers and the bookings made against them.

``weekly_windows`` is a JSON list of ``{"day": 0-6, "start": "HH:MM", "end": "HH:MM"}`` in the
calendar timezone (Monday = 0). A booking row is the durable record; ``gcal_event_id`` links it to
the Google Calendar event created for it.
"""

import secrets
import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class EventType(SQLModel, table=True):
    __tablename__ = "event_type"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    slug: str = Field(unique=True, index=True)
    title: str
    description: str = ""
    duration_minutes: int = 60
    buffer_minutes: int = 0
    weekly_windows: list[dict] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    active: bool = True
    created_at: datetime = Field(default_factory=_utcnow)


class Booking(SQLModel, table=True):
    __tablename__ = "booking"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    event_type_id: uuid.UUID = Field(foreign_key="event_type.id", index=True)
    start: datetime
    end: datetime
    guest_name: str
    guest_email: str = Field(index=True)
    notes: str = ""
    gcal_event_id: str | None = None
    cancel_token: str = Field(default_factory=lambda: secrets.token_urlsafe(24), unique=True, index=True)
    status: str = Field(default="confirmed", index=True)  # confirmed | cancelled
    created_at: datetime = Field(default_factory=_utcnow)
