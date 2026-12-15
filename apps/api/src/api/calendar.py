"""Calendar backend dispatch: calcurse by default, Google Calendar as an optional addon.

Set ``CALENDAR_BACKEND=gcal`` plus ``GCAL_SERVICE_ACCOUNT_FILE`` to use Google Calendar instead of
(or, for freebusy, in addition to — see the routers) calcurse. With ``calcurse`` (default) no
external service is needed at all.

Epic #22 (multi-trainer): every function takes an optional ``trainer``; a trainer with their own
``calcurse_data_dir`` / ``gcal_calendar_id`` gets their own calendar, otherwise the instance-wide
backend config is used.
"""

import logging
from datetime import datetime
from typing import TYPE_CHECKING

from env.gcal import env as cal_env

from . import calcurse_backend, gog_backend

if TYPE_CHECKING:
    from db.models.trainer import Trainer

logger = logging.getLogger(__name__)


class BusySlot:
    def __init__(self, start: datetime, end: datetime):
        self.start = start
        self.end = end


def _backend():
    # "gcal" goes through the gog CLI (the user's existing Google login); "calcurse" is default.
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
    try:
        if cal_env.calendar_backend == "gcal":
            slots = await gog_backend.freebusy(time_min, time_max, calendar_id)
            try:
                # The instance calcurse dir still blocks (unless the trainer owns one).
                slots = [*slots, *(await calcurse_backend.freebusy(time_min, time_max, data_dir))]
            except FileNotFoundError:
                logger.warning("calcurse missing; google busy times still apply")
        else:
            slots = await calcurse_backend.freebusy(time_min, time_max, data_dir)
    except FileNotFoundError:
        logger.warning("calendar program missing; only existing bookings block slots")
        return []
    return slots


async def create_event(
    summary: str, description: str, start: datetime, end: datetime, guest_email: str,
    video_provider: str = "none", video_link: str = "", trainer: "Trainer | None" = None,
) -> tuple[str | None, str | None]:
    """Create the event; returns (event_id, video_url). ``video_url`` is the conference link for
    meet/zoom (gcal backend) or the static ``video_link`` (provider "link")."""
    data_dir, calendar_id = _trainer_cal(trainer)
    backend = _backend()
    video_url = video_link if video_provider == "link" and video_link else None
    try:
        if backend is gog_backend:
            return await backend.create_event(
                summary, description, start, end, guest_email, video_provider, video_link, calendar_id
            )
        return await backend.create_event(
            summary, description, start, end, guest_email, video_provider, video_link, data_dir
        )
    except FileNotFoundError:
        logger.warning("calendar program missing; booking is stored without a calendar event")
        return None, video_url


async def delete_event(event_id: str, trainer: "Trainer | None" = None) -> None:
    data_dir, calendar_id = _trainer_cal(trainer)
    backend = _backend()
    if backend is gog_backend:
        await backend.delete_event(event_id, calendar_id)
    else:
        await backend.delete_event(event_id, data_dir)
