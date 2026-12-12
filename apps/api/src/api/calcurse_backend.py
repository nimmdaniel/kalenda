"""Calcurse as the calendar backend: events are written to and read from calcurse.

Events are imported as iCal (``calcurse -i``) with the booking id as UID and a marker in the
summary, which makes them findable again for deletion (``calcurse -P --filter-pattern <uid>``).
Busy times come from an iCal export of the queried day range (``calcurse -x``).
"""

import asyncio
import re
import tempfile
import uuid
from datetime import datetime
from pathlib import Path

from env.gcal import env as cal_env
from pydantic import BaseModel


class BusySlot(BaseModel):
    start: datetime
    end: datetime


def _data_dir(override: str = "") -> str:
    # Epic #22: a trainer can own a separate calcurse data dir; empty falls back to the instance dir.
    return override or cal_env.calcurse_data_dir or str(Path.home() / ".calcurse")


async def _run(data_dir: str, *args: str) -> str:
    proc = await asyncio.create_subprocess_exec(
        "calcurse", "-D", data_dir, *args,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    out, err = await proc.communicate()
    if proc.returncode != 0:
        raise RuntimeError(f"calcurse {' '.join(args)} failed: {err.decode().strip()}")
    return out.decode()


def _fmt_date(d: datetime) -> str:
    return d.strftime("%m/%d/%Y")


async def freebusy(time_min: datetime, time_max: datetime, data_dir: str = "") -> list[BusySlot]:
    """Busy intervals from calcurse between ``time_min`` and ``time_max`` (UTC-aware).

    ``-Q --format-apt "%s|%e|%m"`` prints one ``start_epoch|end_epoch|message`` line per appointment;
    epochs are local time, converted here to aware datetimes.
    """
    out = await _run(
        _data_dir(data_dir), "-Q", "--from", _fmt_date(time_min), "--to", _fmt_date(time_max), "--format-apt", "%s|%e|%m"
    )
    slots: list[BusySlot] = []
    for line in out.splitlines():
        parts = line.strip().split("|")
        if len(parts) < 2 or not parts[0].isdigit():
            continue
        slots.append(
            BusySlot(
                start=datetime.fromtimestamp(int(parts[0]), tz=__import__("datetime").timezone.utc).astimezone(),
                end=datetime.fromtimestamp(int(parts[1]), tz=__import__("datetime").timezone.utc).astimezone(),
            )
        )
    return slots


async def create_event(
    summary: str, description: str, start: datetime, end: datetime, guest_email: str,
    video_provider: str = "none", video_link: str = "", data_dir: str = "",
) -> tuple[str, str | None]:
    """Import an appointment into calcurse; returns (UID marker, video url).

    calcurse has no conference support, so only a static ``video_link`` (provider "link") is
    appended to the description; meet/zoom need the gcal backend. ``data_dir`` overrides the
    instance calcurse dir (epic #22, per-trainer calendar).
    """
    video_url: str | None = None
    if video_provider == "link" and video_link:
        description = f"{description}\\nVideo: {video_link}"
        video_url = video_link
    uid = f"kalenda-{uuid.uuid4()}"
    # Local floating times: calcurse stores them in its own local timezone.
    local = start.replace(tzinfo=None)
    local_end = end.replace(tzinfo=None)
    ics = (
        "BEGIN:VCALENDAR\n"
        "VERSION:2.0\n"
        "BEGIN:VEVENT\n"
        f"UID:{uid}\n"
        f"DTSTART:{local.strftime('%Y%m%dT%H%M%S')}\n"
        f"DTEND:{local_end.strftime('%Y%m%dT%H%M%S')}\n"
        f"SUMMARY:{summary} [{uid}]\n"
        f"DESCRIPTION:{description} Guest: {guest_email}\\n[{uid}]\n"
        "END:VEVENT\n"
        "END:VCALENDAR\n"
    )
    with tempfile.NamedTemporaryFile("w", suffix=".ics", delete=False) as f:
        f.write(ics)
        path = f.name
    await _run(_data_dir(data_dir), "-i", path, "-q")
    Path(path).unlink(missing_ok=True)
    return uid, video_url


async def delete_event(event_id: str, data_dir: str = "") -> None:
    """Remove the appointment whose UID/summary marker matches ``event_id``."""
    await _run(_data_dir(data_dir), "-P", "--filter-pattern", re.escape(event_id), "-q")
