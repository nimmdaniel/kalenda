"""Stripe payment fields (epic #19): price on the event type, payment state on the booking.

``event_type.price_cents`` (null/0 = free) and ``booking.payment_status``
(none | pending | paid | failed | expired) plus the Stripe references.

Revision ID: 0005_stripe_payment
Revises: 0004_reminder_sent
Create Date: 2026-12-12

"""

import sqlalchemy as sa
from alembic import op

revision = "0005_stripe_payment"
down_revision = "0004_reminder_sent"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("event_type", sa.Column("price_cents", sa.Integer(), nullable=True))
    op.add_column("booking", sa.Column("payment_status", sa.String(), nullable=False, server_default="none"))
    op.add_column("booking", sa.Column("stripe_session_id", sa.String(), nullable=True))
    op.add_column("booking", sa.Column("stripe_payment_intent", sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column("booking", "stripe_payment_intent")
    op.drop_column("booking", "stripe_session_id")
    op.drop_column("booking", "payment_status")
    op.drop_column("event_type", "price_cents")
