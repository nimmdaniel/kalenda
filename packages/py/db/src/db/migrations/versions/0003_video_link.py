"""video conferencing (epic #17): per-event-type static link + resolved link on the booking

Revision ID: 0003_video_link
Revises: 0002_booking_rules_intake
Create Date: 2026-12-12

"""

import sqlalchemy as sa
from alembic import op

revision = "0003_video_link"
down_revision = "0002_booking_rules_intake"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("event_type", sa.Column("video_link", sa.String(), nullable=False, server_default=""))
    op.add_column("booking", sa.Column("video_url", sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column("booking", "video_url")
    op.drop_column("event_type", "video_link")
