"""Blocked days and custom hours on an event type."""

import sqlalchemy as sa
from alembic import op

revision = "0012_date_overrides"
down_revision = "0011_epic16_branding"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "event_type",
        sa.Column("date_overrides", sa.JSON(), nullable=False, server_default="[]"),
    )


def downgrade() -> None:
    op.drop_column("event_type", "date_overrides")
