"""Calendar backend dispatch: calcurse by default, Google Calendar as an optional addon.

Set ``CALENDAR_BACKEND=gcal`` plus ``GCAL_SERVICE_ACCOUNT_FILE`` to use Google Calendar instead of
(or, for freebusy, in addition to — see the routers) calcurse. With ``calcurse`` (default) no
external service is needed at all.
"""

from datetime import datetime

from env.gcal import env as cal_env

from . import calcurse_backend, gog_backend


class BusySlot:
    def __init__(self, start: datetime, end: datetime):
        self.start = start
        self.end = end


def _backend():
    # "gcal" goes through the gog CLI (the user's existing Google login); "calcurse" is default.
    return gog_backend if cal_env.calendar_backend == "gcal" else calcurse_backend


async def freebusy(time_min: datetime, time_max: datetime) -> list:
    """Busy intervals of the active backend. With gcal, calcurse is still consulted as a fallback
    source so locally entered appointments block slots too."""
    slots = await _backend().freebusy(time_min, time_max)
    if cal_env.calendar_backend == "gcal":
        slots = [*slots, *(await calcurse_backend.freebusy(time_min, time_max))]
    return slots


async def create_event(
    summary: str, description: str, start: datetime, end: datetime, guest_email: str,
    video_provider: str = "none", video_link: str = "",
) -> tuple[str, str | None]:
    """Create the event; returns (event_id, video_url). ``video_url`` is the conference link for
    meet/zoom (gcal backend) or the static ``video_link`` (provider "link")."""
    return await _backend().create_event(summary, description, start, end, guest_email, video_provider, video_link)


async def delete_event(event_id: str) -> None:
    await _backend().delete_event(event_id)
