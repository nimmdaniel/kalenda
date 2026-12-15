"""Validation for host branding payloads (epic #16)."""

import re
from urllib.parse import urlparse

_HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
_STRIP_TAGS = re.compile(r"<[^>]+>")

MAX_NAME = 120
MAX_SUBTITLE = 200
MAX_FOOTER = 500
MAX_URL = 2048


class BrandingValidationError(Exception):
    def __init__(self, field_errors: dict[str, str]) -> None:
        self.field_errors = field_errors
        super().__init__(str(field_errors))


def _url_ok(value: str) -> bool:
    if not value:
        return True
    if len(value) > MAX_URL:
        return False
    parsed = urlparse(value)
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


def validate_branding_payload(data: dict) -> dict:
    """Normalize and validate; raises BrandingValidationError on failure."""
    errors: dict[str, str] = {}
    out: dict = {}

    display_name = (data.get("display_name") or "").strip()
    if len(display_name) > MAX_NAME:
        errors["display_name"] = f"max {MAX_NAME} Zeichen"
    out["display_name"] = display_name

    subtitle = (data.get("subtitle") or "").strip()
    if len(subtitle) > MAX_SUBTITLE:
        errors["subtitle"] = f"max {MAX_SUBTITLE} Zeichen"
    out["subtitle"] = subtitle

    accent = (data.get("accent_color") or "#b8956c").strip()
    if accent and not _HEX.match(accent):
        errors["accent_color"] = "Akzentfarbe muss #rrggbb sein"
    out["accent_color"] = accent or "#b8956c"

    logo_url = (data.get("logo_url") or "").strip()
    if logo_url and not _url_ok(logo_url):
        errors["logo_url"] = "Logo-URL muss http(s) sein oder leer"
    out["logo_url"] = logo_url

    for key in ("privacy_url", "imprint_url"):
        val = (data.get(key) or "").strip()
        if val and not _url_ok(val):
            errors[key] = "URL muss http(s) sein oder leer"
        out[key] = val

    footer = data.get("footer_text") or ""
    if _STRIP_TAGS.search(footer):
        errors["footer_text"] = "Kein HTML — nur Plaintext"
    footer_plain = footer.strip()
    if len(footer_plain) > MAX_FOOTER:
        errors["footer_text"] = f"max {MAX_FOOTER} Zeichen"
    out["footer_text"] = footer_plain

    if errors:
        raise BrandingValidationError(errors)
    return out