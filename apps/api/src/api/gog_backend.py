"""Google Calendar via the ``gog`` CLI (the user's existing Google login — no service account).

Used when ``CALENDAR_BACKEND=gcal`` and no ``GCAL_SERVICE_ACCOUNT_FILE`` is set: events are
created/listed/deleted through ``gog calendar``, which authenticates with the stored gog token.
"""

import asyncio
import json
from datetime import datetime
from typing import Any

from env.gcal import env as cal_env
from pydantic import BaseModel


class BusySlot(BaseModel):
    start: datetime
    end: datetime


async def _run(*args: str) -> str:
    proc = await asyncio.create_subprocess_exec(
        "gog", "calendar", *args,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    out, err = await proc.communicate()
    if proc.returncode != 0:
        raise RuntimeError(f"gog {' '.join(args)} failed: {err.decode().strip()}")
    return out.decode()


async def freebusy(time_min: datetime, time_max: datetime, calendar_id: str = "") -> list[BusySlot]:
    # Epic #22: per-trainer calendar id; empty falls back to the instance calendar.
    cid = calendar_id or cal_env.gcal_calendar_id
    out = await _run(
        "events", "list", cid,
        "--from", time_min.isoformat(), "--to", time_max.isoformat(),
        "-j", "--results-only",
    )
    events: list[dict[str, Any]] = json.loads(out) if out.strip() else []
    slots: list[BusySlot] = []
    for event in events:
        start = event.get("start", {}).get("dateTime") or event.get("start", {}).get("date")
        end = event.get("end", {}).get("dateTime") or event.get("end", {}).get("date")
        if start and end:
            slots.append(BusySlot(start=datetime.fromisoformat(start), end=datetime.fromisoformat(end)))
    return slots


async def create_event(
    summary: str, description: str, start: datetime, end: datetime, guest_email: str,
    video_provider: str = "none", video_link: str = "", calendar_id: str = "",
) -> tuple[str, str | None]:
    """Create the gcal event; returns (event id, video url).

    ``meet``/``zoom`` attach a conference via ``gog --with-meet``/``--with-zoom``; ``link`` appends
    the static ``video_link`` to the description.
    """
    extra: list[str] = []
    if video_provider == "meet":
        extra.append("--with-meet")
    elif video_provider == "zoom":
        extra.append("--with-zoom")
    if video_provider == "link" and video_link:
        description = f"{description}\n\nVideo: {video_link}"
    cid = calendar_id or cal_env.gcal_calendar_id
    out = await _run(
        "create", cid,
        "--summary", summary,
        "--description", description,
        "--from", start.isoformat(),
        "--to", end.isoformat(),
        "--attendees", guest_email,
        "--start-timezone", cal_env.gcal_timezone,
        "--end-timezone", cal_env.gcal_timezone,
        *extra,
        "-j", "--results-only", "-y",
    )
    event = json.loads(out) if out.strip() else {}
    video_url: str | None = None
    if video_provider == "link" and video_link:
        video_url = video_link
    elif video_provider in ("meet", "zoom"):
        video_url = event.get("hangoutLink")
        if not video_url:
            for ep in (event.get("conferenceData") or {}).get("entryPoints") or []:
                if ep.get("entryPointType") == "video":
                    video_url = ep.get("uri")
                    break
    return event.get("id", ""), video_url


async def delete_event(event_id: str, calendar_id: str = "") -> None:
    await _run("delete", calendar_id or cal_env.gcal_calendar_id, event_id, "-y", "--no-input")
