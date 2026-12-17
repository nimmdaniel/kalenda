"""Single-owner Google OAuth for serverless deployments, independent of gog."""
import base64
import os
from datetime import datetime
from email.message import EmailMessage
from urllib.parse import quote

import httpx

from env.gcal import env
from .calendar import BusySlot

CALENDAR = "https://www.googleapis.com/calendar/v3"


async def _request(method, url, payload=None):
    async with httpx.AsyncClient(timeout=10) as client:
        token = await client.post("https://oauth2.googleapis.com/token", data={
            "grant_type": "refresh_token",
            "client_id": os.environ["KALENDA_GOOGLE_CLIENT_ID"],
            "client_secret": os.environ["KALENDA_GOOGLE_CLIENT_SECRET"],
            "refresh_token": os.environ["KALENDA_GOOGLE_REFRESH_TOKEN"],
        })
        token.raise_for_status()
        response = await client.request(method, url, json=payload, headers={
            "Authorization": "Bearer " + token.json()["access_token"]
        })
        if method == "DELETE" and response.status_code in (204, 410):
            return
        response.raise_for_status()
        return response.json()


async def send_mail(message: EmailMessage):
    raw = base64.urlsafe_b64encode(message.as_bytes()).decode("ascii")
    await _request("POST", "https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {"raw": raw})


async def freebusy(start, end, calendar_id):
    cid = calendar_id or env.gcal_calendar_id
    result = await _request("POST", CALENDAR + "/freeBusy", {
        "timeMin": start.isoformat(), "timeMax": end.isoformat(), "items": [{"id": cid}],
    })
    calendar = result["calendars"][cid]
    if calendar.get("errors"):
        raise RuntimeError("Google Calendar free/busy unavailable")
    return [BusySlot(datetime.fromisoformat(x["start"]), datetime.fromisoformat(x["end"]))
            for x in calendar["busy"]]


def _events(calendar_id):
    return CALENDAR + "/calendars/" + quote(calendar_id or env.gcal_calendar_id, safe="") + "/events"


async def create_event(summary, description, start, end, guest_email, video_provider, video_link, calendar_id):
    # Kalenda sends the guest a separate confirmation with ICS. Avoid duplicate invitations.
    link = video_link if video_provider == "link" else None
    event = await _request("POST", _events(calendar_id), {
        "summary": summary, "description": (description or "") + (f"\n{link}" if link else ""),
        "start": {"dateTime": start.isoformat()}, "end": {"dateTime": end.isoformat()},
    })
    return "google:" + event["id"], link


async def delete_event(event_id, calendar_id):
    if not event_id.startswith("google:"):
        raise ValueError("Booking belongs to a different calendar backend")
    await _request("DELETE", _events(calendar_id) + "/" + quote(event_id[7:], safe=""))
