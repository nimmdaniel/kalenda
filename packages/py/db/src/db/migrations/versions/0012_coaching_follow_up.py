"""Epic 25: follow-up event slug on event types and coaching outcome on bookings."""

import sqlalchemy as sa
from alembic import op

revision = "0012_coaching_follow_up"
down_revision = "0011_epic16_branding"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "event_type",
        sa.Column("follow_up_slug", sa.String(), nullable=False, server_default=""),
        if_not_exists=True,
    )
    op.add_column(
        "booking",
        sa.Column("coaching_status", sa.String(), nullable=False, server_default="none"),
    )
    op.create_index("ix_booking_coaching_status", "booking", ["coaching_status"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_booking_coaching_status", table_name="booking")
    op.drop_column("booking", "coaching_status")
    # Preserve the shared follow-up column when this branch is downgraded.