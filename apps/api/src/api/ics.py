"""ICS calendar export for confirmed bookings (Epic 13)."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone


def _ics_dt(dt: datetime) -> str:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")


def build_ics(
    *,
    uid: str,
    summary: str,
    description: str,
    location: str,
    start: datetime,
    end: datetime,
    url: str | None = None,
) -> str:
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//kalenda//booking//DE",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        f"UID:{uid}",
        f"DTSTAMP:{_ics_dt(datetime.now(timezone.utc))}",
        f"DTSTART:{_ics_dt(start)}",
        f"DTEND:{_ics_dt(end)}",
        f"SUMMARY:{_escape_ics(summary)}",
    ]
    if description:
        lines.append(f"DESCRIPTION:{_escape_ics(description)}")
    if location:
        lines.append(f"LOCATION:{_escape_ics(location)}")
    if url:
        lines.append(f"URL:{_escape_ics(url)}")
    lines.extend(["END:VEVENT", "END:VCALENDAR"])
    return "\r\n".join(lines) + "\r\n"


def booking_uid(booking_id: str) -> str:
    return f"{booking_id}@kalenda"


def new_fallback_uid() -> str:
    return f"{uuid.uuid4()}@kalenda"


def _escape_ics(text: str) -> str:
    return text.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def google_calendar_template_url(
    *,
    title: str,
    start: datetime,
    end: datetime,
    details: str,
    location: str,
) -> str:
    from urllib.parse import quote

    def fmt(dt: datetime) -> str:
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")

    params = [
        f"action=TEMPLATE",
        f"text={quote(title)}",
        f"dates={fmt(start)}/{fmt(end)}",
        f"details={quote(details)}",
        f"location={quote(location)}",
    ]
    return "https://calendar.google.com/calendar/render?" + "&".join(params)