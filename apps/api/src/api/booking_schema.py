"""Shared booking guest validation (Epic 13). Mirrors `apps/web/src/booking/bookingFormSchema.ts`."""

from __future__ import annotations

import re
from typing import Any

from pydantic import BaseModel, EmailStr, Field, field_validator


class GuestBookingFields(BaseModel):
    guest_name: str = Field(min_length=1, max_length=120)
    guest_email: EmailStr
    guest_phone: str | None = Field(default=None, max_length=40)
    guest_note: str = Field(default="", max_length=2000)
    tz: str = Field(min_length=1, max_length=64)
    privacy_accepted: bool
    website: str = ""  # honeypot — must stay empty

    @field_validator("guest_name", "guest_note", "guest_phone", mode="before")
    @classmethod
    def strip_strings(cls, v: Any) -> Any:
        if v is None:
            return v
        if isinstance(v, str):
            return v.strip()
        return v

    @field_validator("guest_phone")
    @classmethod
    def phone_chars(cls, v: str | None) -> str | None:
        if not v:
            return None
        if len(v) > 40:
            raise ValueError("Telefonnummer ist zu lang.")
        if not re.match(r"^[\d\s+().\-/]{4,40}$", v):
            raise ValueError("Telefonnummer enthält ungültige Zeichen.")
        return v

    @field_validator("privacy_accepted")
    @classmethod
    def privacy_required(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Bitte bestätige die Datenschutzerklärung.")
        return v


def german_validation_errors(exc: Exception) -> dict[str, str]:
    """Map pydantic ValidationError to field → German message."""
    from pydantic import ValidationError

    if not isinstance(exc, ValidationError):
        return {"_form": str(exc)}
    out: dict[str, str] = {}
    for err in exc.errors():
        loc = err.get("loc", ())
        key = str(loc[0]) if loc else "_form"
        msg = err.get("msg", "Ungültig")
        if msg.startswith("Value error,"):
            msg = msg.split(",", 1)[-1].strip()
        out[key] = msg
    return out