"""Instance / per-trainer host branding (epic #16)."""

import uuid
from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class HostBranding(SQLModel, table=True):
    __tablename__ = "host_branding"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    # Null = singleton instance row; future multi-host uses trainer_id.
    trainer_id: uuid.UUID | None = Field(default=None, foreign_key="trainer.id", index=True)
    display_name: str = ""
    subtitle: str = ""
    logo_url: str = ""
    accent_color: str = "#b8956c"
    privacy_url: str = ""
    imprint_url: str = ""
    footer_text: str = ""
    updated_at: datetime = Field(default_factory=_utcnow)