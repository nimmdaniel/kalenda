"""pageview table for analytics (epic #20): availability lookups per event type.

Revision ID: 0006_pageview
Revises: 0005_stripe_payment
Create Date: 2026-12-12

"""

import sqlalchemy as sa
from alembic import op

revision = "0006_pageview"
down_revision = "0005_stripe_payment"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "pageview",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("kind", sa.String(), nullable=False, server_default="availability_view"),
        sa.Column("event_type_id", sa.UUID(), sa.ForeignKey("event_type.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_pageview_kind", "pageview", ["kind"])
    op.create_index("ix_pageview_event_type_id", "pageview", ["event_type_id"])
    op.create_index("ix_pageview_created_at", "pageview", ["created_at"])


def downgrade() -> None:
    op.drop_table("pageview")
