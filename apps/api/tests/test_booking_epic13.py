import pytest
from api.booking_schema import GuestBookingFields
from api.ics import build_ics
from api.rate_limit import check_rate_limit, reset_rate_limits_for_tests
from pydantic import ValidationError


def test_guest_schema_requires_privacy() -> None:
    with pytest.raises(ValidationError):
        GuestBookingFields.model_validate(
            {
                "guest_name": "Anna",
                "guest_email": "a@example.com",
                "tz": "Europe/Vienna",
                "privacy_accepted": False,
            }
        )


def test_rate_limit_blocks_after_max() -> None:
    reset_rate_limits_for_tests()
    ip = "test-ip-epic13"
    for _ in range(10):
        assert check_rate_limit(ip) is True
    assert check_rate_limit(ip) is False


def test_ics_contains_vevent() -> None:
    from datetime import datetime, timezone

    start = datetime(2026, 12, 14, 9, 0, tzinfo=timezone.utc)
    end = datetime(2026, 12, 14, 9, 30, tzinfo=timezone.utc)
    body = build_ics(
        uid="demo@kalenda",
        summary="Test",
        description="Desc",
        location="Zoom",
        start=start,
        end=end,
    )
    assert "BEGIN:VEVENT" in body
    assert "DTSTART:20261214T090000Z" in body

def test_public_routes_match_web_paths() -> None:
    from api.main import app

    paths = app.openapi()["paths"]
    assert "post" in paths["/api/public/event-types/{slug}/bookings"]
    assert "get" in paths["/api/public/bookings/{public_token}"]
    assert "get" in paths["/api/public/bookings/{public_token}/ics"]
