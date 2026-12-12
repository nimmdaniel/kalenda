"""Trainer table (epic #22, round-robin / multi-trainer): the people a booking can be assigned to.

A trainer optionally owns a calendar of their own — a separate calcurse data dir and/or a Google
calendar id. When neither is set, the instance-wide calendar backend (env) is used, which keeps
single-trainer setups working unchanged. ``event_type.assigned_trainer_ids`` limits which trainers
are eligible for an event type (empty = all active trainers, i.e. round-robin across the team).
"""

import uuid
from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Trainer(SQLModel, table=True):
    __tablename__ = "trainer"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str
    email: str = Field(index=True)
    active: bool = True
    # Optional per-trainer calendar overrides; empty = use the instance-wide backend config.
    calcurse_data_dir: str = ""
    gcal_calendar_id: str = ""
    created_at: datetime = Field(default_factory=_utcnow)
