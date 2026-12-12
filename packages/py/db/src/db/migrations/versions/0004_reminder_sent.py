"""reminder de-dup flags on bookings (epic #18): {"1440": iso, "60": iso}

Revision ID: 0004_reminder_sent
Revises: 0003_video_link
Create Date: 2026-12-12

"""

import sqlalchemy as sa
from alembic import op

revision = "0004_reminder_sent"
down_revision = "0003_video_link"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("booking", sa.Column("reminder_sent", sa.JSON(), nullable=False, server_default="{}"))


def downgrade() -> None:
    op.drop_column("booking", "reminder_sent")
