"""Epic 13: guest phone/timezone + optional phone on event types

Revision ID: 0009_epic13_guest_fields
Revises: 0008_trainers
Create Date: 2026-12-14

"""

import sqlalchemy as sa
from alembic import op

revision = "0009_epic13_guest_fields"
down_revision = "0008_trainers"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("booking", sa.Column("guest_phone", sa.String(), nullable=True))
    op.add_column(
        "booking",
        sa.Column("guest_timezone", sa.String(), nullable=False, server_default="Europe/Vienna"),
    )
    op.add_column(
        "event_type",
        sa.Column("collect_guest_phone", sa.Boolean(), nullable=False, server_default=sa.false()),
    )


def downgrade() -> None:
    op.drop_column("event_type", "collect_guest_phone")
    op.drop_column("booking", "guest_timezone")
    op.drop_column("booking", "guest_phone")