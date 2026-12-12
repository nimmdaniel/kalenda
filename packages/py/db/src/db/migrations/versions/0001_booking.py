"""booking baseline: event_type + booking tables

Revision ID: 0001_booking
Revises:
Create Date: 2026-12-12

"""

import sqlalchemy as sa
from alembic import op

revision = "0001_booking"
down_revision = None
branch_labels = ("booking",)
depends_on = None


def upgrade() -> None:
    op.create_table(
        "event_type",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("slug", sa.String(), nullable=False, unique=True),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("description", sa.String(), nullable=False, server_default=""),
        sa.Column("duration_minutes", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("buffer_minutes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("weekly_windows", sa.JSON(), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_event_type_slug", "event_type", ["slug"], unique=True)
    op.create_table(
        "booking",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("event_type_id", sa.UUID(), sa.ForeignKey("event_type.id"), nullable=False),
        sa.Column("start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end", sa.DateTime(timezone=True), nullable=False),
        sa.Column("guest_name", sa.String(), nullable=False),
        sa.Column("guest_email", sa.String(), nullable=False),
        sa.Column("notes", sa.String(), nullable=False, server_default=""),
        sa.Column("gcal_event_id", sa.String(), nullable=True),
        sa.Column("cancel_token", sa.String(), nullable=False, unique=True),
        sa.Column("status", sa.String(), nullable=False, server_default="confirmed"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_booking_event_type_id", "booking", ["event_type_id"])
    op.create_index("ix_booking_guest_email", "booking", ["guest_email"])
    op.create_index("ix_booking_cancel_token", "booking", ["cancel_token"], unique=True)
    op.create_index("ix_booking_status", "booking", ["status"])


def downgrade() -> None:
    op.drop_table("booking")
    op.drop_table("event_type")
