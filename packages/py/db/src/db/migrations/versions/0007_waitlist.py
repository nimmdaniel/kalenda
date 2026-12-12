"""waitlist_entry table (epic #21): guests waiting for a freed slot per event type and day.

Revision ID: 0007_waitlist
Revises: 0006_pageview
Create Date: 2026-12-12

"""

import sqlalchemy as sa
from alembic import op

revision = "0007_waitlist"
down_revision = "0006_pageview"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "waitlist_entry",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("event_type_id", sa.UUID(), sa.ForeignKey("event_type.id"), nullable=False),
        sa.Column("guest_email", sa.String(), nullable=False),
        sa.Column("guest_name", sa.String(), nullable=False, server_default=""),
        sa.Column("slot_date", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_waitlist_entry_event_type_id", "waitlist_entry", ["event_type_id"])
    op.create_index("ix_waitlist_entry_guest_email", "waitlist_entry", ["guest_email"])
    op.create_index("ix_waitlist_entry_slot_date", "waitlist_entry", ["slot_date"])


def downgrade() -> None:
    op.drop_table("waitlist_entry")
