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
    # Per-date blocks and custom hours. {"date","kind":"closed"|"custom","windows":[{"start","end"}]}.
    date_overrides: list[dict] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    # Booking rules (epic #6): earliest bookable lead time and per-day cap.
    min_lead_hours: int = 0
    max_bookings_per_day: int | None = None
    # Intake questions (epic #7): JSON list of {"key","label","type","required","options"}.
    intake_fields: list[dict] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    # Video (epic #17): static meeting link for this event type ("" = use global provider/default).
    video_link: str = ""
    # Payment (epic #19): price in cents; null/0 = free booking.
    price_cents: int | None = None
    # Round-robin (epic #22): trainer ids eligible for this event type; empty = all active trainers.
    assigned_trainer_ids: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    # Epic 13: show optional phone field on the public invitee form.
    collect_guest_phone: bool = False
    # Epic 16: how/where the appointment happens (public copy only; not the meeting URL).
    location_kind: str = "video"  # video | phone | in_person
    location_text: str = ""
    active: bool = True
    # Optional next offer (slug of another event type). Empty = none.
    follow_up_slug: str = ""
    created_at: datetime = Field(default_factory=_utcnow)


class Booking(SQLModel, table=True):
    __tablename__ = "booking"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    event_type_id: uuid.UUID = Field(foreign_key="event_type.id", index=True)
    start: datetime
    end: datetime
    guest_name: str
    guest_email: str = Field(index=True)
    guest_phone: str | None = None
    guest_timezone: str = "Europe/Vienna"
    notes: str = ""
    # Answers to the event type's intake fields (epic #7): {"key": "value"}.
    answers: dict = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))
    gcal_event_id: str | None = None
    # Resolved video-conference URL for this booking (epic #17), e.g. the Meet link.
    video_url: str | None = None
    # Reminder de-dup (epic #18): {"<offset_minutes>": iso timestamp of when the mail was sent}.
    reminder_sent: dict = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))
    # Payment (epic #19): none | pending | paid | failed | expired, plus the Stripe references.
    payment_status: str = Field(default="none", index=True)
    stripe_session_id: str | None = None
    stripe_payment_intent: str | None = None
    cancel_token: str = Field(default_factory=lambda: secrets.token_urlsafe(24), unique=True, index=True)
    # Round-robin (epic #22): the trainer this booking was assigned to; null = solo/instance calendar.
    trainer_id: uuid.UUID | None = Field(default=None, foreign_key="trainer.id", index=True)
    status: str = Field(default="confirmed", index=True)  # confirmed | cancelled | no_show
    cancel_reason: str | None = None
    cancelled_at: datetime | None = None
    created_at: datetime = Field(default_factory=_utcnow)


class WaitlistEntry(SQLModel, table=True):
    """Waitlist (epic #21): guests waiting for a slot of an event type on a given day."""

    __tablename__ = "waitlist_entry"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    event_type_id: uuid.UUID = Field(foreign_key="event_type.id", index=True)
    guest_email: str = Field(index=True)
    guest_name: str = ""
    # Day (YYYY-MM-DD) the guest is waiting for, in the calendar timezone.
    slot_date: str = Field(index=True)
    created_at: datetime = Field(default_factory=_utcnow)


class Pageview(SQLModel, table=True):
    """Analytics events (epic #20): one row per public availability lookup, for conversion stats."""

    __tablename__ = "pageview"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    kind: str = Field(default="availability_view", index=True)
    event_type_id: uuid.UUID | None = Field(default=None, foreign_key="event_type.id", index=True)
    created_at: datetime = Field(default_factory=_utcnow, index=True)
