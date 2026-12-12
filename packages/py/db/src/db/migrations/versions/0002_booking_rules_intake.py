"""booking rules + intake fields: min_lead_hours, max_bookings_per_day, intake_fields, answers

Revision ID: 0002_booking_rules_intake
Revises: 0001_booking
Create Date: 2026-12-12

"""

import sqlalchemy as sa
from alembic import op

revision = "0002_booking_rules_intake"
down_revision = "0001_booking"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("event_type", sa.Column("min_lead_hours", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("event_type", sa.Column("max_bookings_per_day", sa.Integer(), nullable=True))
    op.add_column("event_type", sa.Column("intake_fields", sa.JSON(), nullable=False, server_default="[]"))
    op.add_column("booking", sa.Column("answers", sa.JSON(), nullable=False, server_default="{}"))


def downgrade() -> None:
    op.drop_column("booking", "answers")
    op.drop_column("event_type", "intake_fields")
    op.drop_column("event_type", "max_bookings_per_day")
    op.drop_column("event_type", "min_lead_hours")
