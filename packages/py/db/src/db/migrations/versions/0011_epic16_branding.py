"""Epic 16: host branding table + event type location fields."""

import sqlalchemy as sa
from alembic import op

revision = "0011_epic16_branding"
down_revision = "0010_epic14_cancel_meta"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "host_branding",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("trainer_id", sa.Uuid(), nullable=True),
        sa.Column("display_name", sa.String(), nullable=False, server_default=""),
        sa.Column("subtitle", sa.String(), nullable=False, server_default=""),
        sa.Column("logo_url", sa.String(), nullable=False, server_default=""),
        sa.Column("accent_color", sa.String(), nullable=False, server_default="#b8956c"),
        sa.Column("privacy_url", sa.String(), nullable=False, server_default=""),
        sa.Column("imprint_url", sa.String(), nullable=False, server_default=""),
        sa.Column("footer_text", sa.String(), nullable=False, server_default=""),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["trainer_id"], ["trainer.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_host_branding_trainer_id", "host_branding", ["trainer_id"], unique=False)
    # Exactly one instance row (trainer_id IS NULL).
    op.execute(
        "CREATE UNIQUE INDEX uq_host_branding_instance ON host_branding ((trainer_id IS NULL)) "
        "WHERE trainer_id IS NULL"
    )
    op.execute(
        "CREATE UNIQUE INDEX uq_host_branding_trainer ON host_branding (trainer_id) "
        "WHERE trainer_id IS NOT NULL"
    )

    op.add_column(
        "event_type",
        sa.Column("location_kind", sa.String(), nullable=False, server_default="video"),
    )
    op.add_column(
        "event_type",
        sa.Column("location_text", sa.String(), nullable=False, server_default=""),
    )


def downgrade() -> None:
    op.drop_column("event_type", "location_text")
    op.drop_column("event_type", "location_kind")
    op.drop_index("uq_host_branding_trainer", table_name="host_branding")
    op.drop_index("uq_host_branding_instance", table_name="host_branding")
    op.drop_index("ix_host_branding_trainer_id", table_name="host_branding")
    op.drop_table("host_branding")