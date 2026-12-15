"""Optional next offer on an event type."""

import sqlalchemy as sa
from alembic import op

revision = "0013_follow_up_slug"
down_revision = "0012_date_overrides"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "event_type",
        sa.Column("follow_up_slug", sa.String(), nullable=False, server_default=""),
    )


def downgrade() -> None:
    op.drop_column("event_type", "follow_up_slug")
