"""Dispatch to calcurse, local gog (gcal), or hosted Google OAuth (google_api)."""

from datetime import datetime
from typing import TYPE_CHECKING

from env.gcal import env as cal_env

from . import calcurse_backend, gog_backend

if TYPE_CHECKING:
    from db.models.trainer import Trainer


class BusySlot:
    def __init__(self, start: datetime, end: datetime):
        self.start = start
        self.end = end


def _backend():
    if cal_env.calendar_backend == "google_api":
        from . import google_api
        return google_api
    return gog_backend if cal_env.calendar_backend == "gcal" else calcurse_backend


def _trainer_cal(trainer: "Trainer | None") -> tuple[str, str]:
    """(calcurse data_dir, gcal calendar_id) overrides for a trainer; empty = instance defaults."""
    if trainer is None:
        return "", ""
    return trainer.calcurse_data_dir or "", trainer.gcal_calendar_id or ""


async def freebusy(time_min: datetime, time_max: datetime, trainer: "Trainer | None" = None) -> list:
    """Busy intervals of the active backend. With gcal, calcurse is still consulted as a fallback
    source so locally entered appointments block slots too."""
    data_dir, calendar_id = _trainer_cal(trainer)
    if cal_env.calendar_backend == "google_api":
        return await _backend().freebusy(time_min, time_max, calendar_id)
    if cal_env.calendar_backend == "gcal":
        slots = await gog_backend.freebusy(time_min, time_max, calendar_id)
        # The instance calcurse dir still blocks (unless the trainer owns one).
        slots = [*slots, *(await calcurse_backend.freebusy(time_min, time_max, data_dir))]
    else:
        slots = await calcurse_backend.freebusy(time_min, time_max, data_dir)
    return slots


async def create_event(
    summary: str, description: str, start: datetime, end: datetime, guest_email: str,
    video_provider: str = "none", video_link: str = "", trainer: "Trainer | None" = None,
) -> tuple[str, str | None]:
    """Create the event; returns (event_id, video_url). ``video_url`` is the conference link for
    meet/zoom (gcal backend) or the static ``video_link`` (provider "link")."""
    data_dir, calendar_id = _trainer_cal(trainer)
    backend = _backend()
    if backend is not calcurse_backend:
        return await backend.create_event(
            summary, description, start, end, guest_email, video_provider, video_link, calendar_id
        )
    return await backend.create_event(
        summary, description, start, end, guest_email, video_provider, video_link, data_dir
    )


async def delete_event(event_id: str, trainer: "Trainer | None" = None) -> None:
    data_dir, calendar_id = _trainer_cal(trainer)
    backend = _backend()
    if backend is not calcurse_backend:
        await backend.delete_event(event_id, calendar_id)
    else:
        await backend.delete_event(event_id, data_dir)
