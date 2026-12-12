"""trainer table + round-robin assignment (epic #22): trainer rows, booking.trainer_id,
event_type.assigned_trainer_ids.

Revision ID: 0008_trainers
Revises: 0007_waitlist
Create Date: 2026-12-12

"""

import sqlalchemy as sa
from alembic import op

revision = "0008_trainers"
down_revision = "0007_waitlist"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "trainer",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("email", sa.String(), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("calcurse_data_dir", sa.String(), nullable=False, server_default=""),
        sa.Column("gcal_calendar_id", sa.String(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_trainer_email", "trainer", ["email"])
    op.add_column(
        "booking",
        sa.Column("trainer_id", sa.UUID(), sa.ForeignKey("trainer.id"), nullable=True),
    )
    op.create_index("ix_booking_trainer_id", "booking", ["trainer_id"])
    op.add_column(
        "event_type",
        sa.Column("assigned_trainer_ids", sa.JSON(), nullable=False, server_default="[]"),
    )


def downgrade() -> None:
    op.drop_column("event_type", "assigned_trainer_ids")
    op.drop_index("ix_booking_trainer_id", table_name="booking")
    op.drop_column("booking", "trainer_id")
    op.drop_index("ix_trainer_email", table_name="trainer")
    op.drop_table("trainer")
