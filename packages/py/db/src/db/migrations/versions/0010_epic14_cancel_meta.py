"""Epic 14: host cancel metadata + list index."""

from alembic import op
import sqlalchemy as sa

revision = "0010_epic14_cancel_meta"
down_revision = "0009_epic13_guest_fields"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("booking", sa.Column("cancel_reason", sa.String(), nullable=True))
    op.add_column("booking", sa.Column("cancelled_at", sa.DateTime(timezone=True), nullable=True))
    op.create_index("ix_booking_trainer_start", "booking", ["trainer_id", "start"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_booking_trainer_start", table_name="booking")
    op.drop_column("booking", "cancelled_at")
    op.drop_column("booking", "cancel_reason")