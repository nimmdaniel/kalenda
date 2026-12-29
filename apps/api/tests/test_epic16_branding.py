"""Epic 16: branding validation and admin auth."""

import pytest
from api.branding_public import guest_location_fields
from api.branding_validate import BrandingValidationError, validate_branding_payload
from db.models.booking import EventType
from env.admin import env as admin_env


def test_validate_branding_rejects_bad_color() -> None:
    with pytest.raises(BrandingValidationError) as exc:
        validate_branding_payload({"accent_color": "red"})
    assert "accent_color" in exc.value.field_errors


def test_validate_branding_strips_footer_html() -> None:
    with pytest.raises(BrandingValidationError) as exc:
        validate_branding_payload({"footer_text": "<b>hi</b>"})
    assert "footer_text" in exc.value.field_errors


def test_guest_location_video_hint() -> None:
    et = EventType(slug="x", title="T", location_kind="video", location_text="")
    label, hint = guest_location_fields(et)
    assert label == ""
    assert "Videocall" in hint


def test_admin_branding_requires_token(client, monkeypatch) -> None:
    from conftest import build_app
    from fastapi.testclient import TestClient

    monkeypatch.setattr(admin_env, "admin_token", "secret")
    c = TestClient(build_app())
    assert c.get("/api/admin/branding").status_code == 401