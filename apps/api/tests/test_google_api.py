import asyncio
import base64
import json
from datetime import datetime, timedelta, timezone
from email import message_from_bytes
from email.policy import default

import httpx
import pytest

from api import calendar, google_api, mail


def test_google_booking(monkeypatch):
    monkeypatch.setattr(calendar.cal_env, "calendar_backend", "google_api")
    monkeypatch.setattr(calendar.cal_env, "gcal_calendar_id", "primary")
    monkeypatch.setattr(mail.mail_env, "gmail_api_enabled", True)
    monkeypatch.setattr(mail.cal_env, "booking_notify_email", "owner@example.org")
    for key in ("CLIENT_ID", "CLIENT_SECRET", "REFRESH_TOKEN"):
        monkeypatch.setenv("KALENDA_GOOGLE_" + key, "fake")
    start = datetime(2026, 12, 21, 10, tzinfo=timezone.utc)
    end = start + timedelta(minutes=30)
    calls = []

    def handler(req):
        if req.url.host == "oauth2.googleapis.com":
            assert b"refresh_token=fake" in req.content
            return httpx.Response(200, json={"access_token": "test"})
        assert req.headers["authorization"] == "Bearer test"
        calls.append(req.url.path)
        if req.method == "DELETE":
            assert req.url.path.endswith("/events/abc")
            return httpx.Response(204)
        data = json.loads(req.content)
        if req.url.path.endswith("/freeBusy"):
            assert data["items"] == [{"id": "primary"}]
            busy = [{"start": start.isoformat(), "end": end.isoformat()}]
            return httpx.Response(200, json={"calendars": {"primary": {"busy": busy}}})
        if req.url.path.endswith("/events"):
            assert data["summary"] == "Gym-Check"
            return httpx.Response(200, json={"id": "abc"})
        msg = message_from_bytes(base64.urlsafe_b64decode(data["raw"]), policy=default)
        assert msg["To"] == "guest@example.org"
        assert next(msg.iter_attachments()).get_filename() == "termin.ics"
        return httpx.Response(200, json={"id": "sent"})

    client = httpx.AsyncClient
    monkeypatch.setattr(google_api.httpx, "AsyncClient",
                        lambda **kw: client(transport=httpx.MockTransport(handler), **kw))

    async def run():
        assert (await calendar.freebusy(start, end))[0].end == end
        event, _ = await calendar.create_event("Gym-Check", "", start, end, "guest@example.org")
        await mail._send("guest@example.org", "Termin", "Hallo", ics_content="BEGIN:VCALENDAR")
        await calendar.delete_event(event)
        assert len(calls) == 4

    asyncio.run(run())


def test_google_busy_error_is_not_availability(monkeypatch):
    async def denied(*args):
        return {"calendars": {"primary": {"errors": [{"reason": "notFound"}]}}}

    monkeypatch.setattr(google_api, "_request", denied)
    now = datetime.now(timezone.utc)
    with pytest.raises(RuntimeError):
        asyncio.run(google_api.freebusy(now, now + timedelta(hours=1), "primary"))
