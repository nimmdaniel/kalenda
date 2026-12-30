"""Epic 14 admin bookings helpers."""

import base64
import json
import uuid
from datetime import datetime, timezone

import pytest
from api.routers.api.admin import bookings as admin_bookings


def test_cursor_roundtrip() -> None:
    start = datetime(2026, 12, 14, 10, 0, tzinfo=timezone.utc)
    bid = uuid.uuid4()
    enc = admin_bookings._encode_cursor(start, bid)
    got_start, got_id = admin_bookings._decode_cursor(enc)
    assert got_start == start
    assert got_id == bid


def test_decode_invalid_cursor() -> None:
    from fastapi import HTTPException

    with pytest.raises(HTTPException):
        admin_bookings._decode_cursor("not-a-cursor")


def test_bucket_counts_model() -> None:
    data = admin_bookings.AdminBookingCounts(upcoming=1, past=2, cancelled=3)
    assert data.model_dump() == {"upcoming": 1, "past": 2, "cancelled": 3}


def test_admin_bookings_list_requires_bearer(client, monkeypatch) -> None:
    from conftest import build_app
    from env.admin import env as admin_env
    from fastapi.testclient import TestClient

    monkeypatch.setattr(admin_env, "admin_token", "test-admin-secret")
    c = TestClient(build_app())
    assert c.get("/api/admin/bookings").status_code == 401
    res = c.get(
        "/api/admin/bookings",
        headers={"Authorization": "Bearer wrong"},
    )
    assert res.status_code == 401