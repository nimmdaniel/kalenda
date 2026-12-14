"""Shared host-branding serializers and event-location copy (epic #16)."""

from pydantic import BaseModel, Field

from db.models.booking import EventType
from db.models.host_branding import HostBranding

VIDEO_HINT_DE = "Videocall – Link kommt mit der Bestätigung"


class BrandingPublic(BaseModel):
    display_name: str = ""
    subtitle: str = ""
    logo_url: str = ""
    accent_color: str = "#b8956c"
    privacy_url: str = ""
    imprint_url: str = ""
    footer_text: str = ""


def branding_to_public(row: HostBranding | None) -> BrandingPublic:
    if row is None:
        return BrandingPublic()
    return BrandingPublic(
        display_name=row.display_name or "",
        subtitle=row.subtitle or "",
        logo_url=row.logo_url or "",
        accent_color=row.accent_color or "#b8956c",
        privacy_url=row.privacy_url or "",
        imprint_url=row.imprint_url or "",
        footer_text=row.footer_text or "",
    )


def guest_location_fields(et: EventType) -> tuple[str, str]:
    """Return (location_label, video_hint) for the public booking UI."""
    kind = (et.location_kind or "video").strip().lower()
    text = (et.location_text or "").strip()
    if kind == "video":
        return text, VIDEO_HINT_DE
    if kind == "phone":
        return text or "Telefon", ""
    return text or "", ""


class EventLocationPublic(BaseModel):
    location_kind: str = "video"
    location_label: str = ""
    video_hint: str = Field(default="", description="Shown for video meetings; never the join URL")