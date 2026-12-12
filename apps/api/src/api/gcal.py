"""Google Calendar access for the booking API.

Uses a service account (``GCAL_SERVICE_ACCOUNT_FILE``) so the API can read free/busy and create
or delete events without an interactive OAuth dance. ``google-auth`` signs the JWT; plain httpx
carries the calendar calls.
"""

import json
import uuid
from datetime import datetime
from pathlib import Path

import httpx
from env.gcal import env as gcal_env
from google.auth.transport.requests import Request
from google.oauth2 import service_account
from pydantic import BaseModel

_SCOPES = ["https://www.googleapis.com/auth/calendar"]
_FREEBUSY_URL = "https://www.googleapis.com/calendar/v3/freeBusy"
_CALENDAR_API = "https://www.googleapis.com/calendar/v3/calendars"


class BusySlot(BaseModel):
    start: datetime
    end: datetime


def _credentials() -> service_account.Credentials:
    info = json.loads(Path(gcal_env.gcal_service_account_file).read_text())
    return service_account.Credentials.from_service_account_info(info, scopes=_SCOPES)


async def _token() -> str:
    creds = _credentials()
    if not creds.valid:
        creds.refresh(Request())
    return creds.token


async def freebusy(time_min: datetime, time_max: datetime) -> list[BusySlot]:
    """Busy intervals of the configured calendar between ``time_min`` and ``time_max`` (UTC-aware).

    Without a configured service account (local dev), reports nothing busy.
    """
    if not gcal_env.gcal_service_account_file:
        return []
    token = await _token()
    async with httpx.AsyncClient() as client:
        response = await client.post(
            _FREEBUSY_URL,
            headers={"Authorization": f"Bearer {token}"},
            json={
                "timeMin": time_min.isoformat(),
                "timeMax": time_max.isoformat(),
                "items": [{"id": gcal_env.gcal_calendar_id}],
            },
            timeout=15,
        )
    response.raise_for_status()
    busy = response.json().get("calendars", {}).get(gcal_env.gcal_calendar_id, {}).get("busy", [])
    return [BusySlot(start=datetime.fromisoformat(b["start"]), end=datetime.fromisoformat(b["end"])) for b in busy]


async def create_event(summary: str, description: str, start: datetime, end: datetime, guest_email: str) -> str:
    """Create a calendar event with the guest as attendee; returns the event id.

    Without a configured service account (local dev), returns a dry-run id instead.
    """
    if not gcal_env.gcal_service_account_file:
        return f"dry-run-{uuid.uuid4()}"
    token = await _token()
    body = {
        "summary": summary,
        "description": description,
        "start": {"dateTime": start.isoformat(), "timeZone": gcal_env.gcal_timezone},
        "end": {"dateTime": end.isoformat(), "timeZone": gcal_env.gcal_timezone},
        "attendees": [{"email": guest_email}],
    }
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{_CALENDAR_API}/{gcal_env.gcal_calendar_id}/events",
            headers={"Authorization": f"Bearer {token}"},
            json=body,
            timeout=15,
        )
    response.raise_for_status()
    return response.json()["id"]


async def delete_event(event_id: str) -> None:
    if not gcal_env.gcal_service_account_file or event_id.startswith("dry-run-"):
        return
    token = await _token()
    async with httpx.AsyncClient() as client:
        response = await client.delete(
            f"{_CALENDAR_API}/{gcal_env.gcal_calendar_id}/events/{event_id}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=15,
        )
    response.raise_for_status()
