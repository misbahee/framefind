"""rename_events_owner_id_to_organizer_id

Revision ID: 57e09bcbe2a0
Revises: 32ed3a56fdbe
Create Date: 2026-12-04 10:50:38.274013

"""

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "57e09bcbe2a0"
down_revision: str | Sequence[str] | None = "32ed3a56fdbe"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.alter_column("events", "owner_id", new_column_name="organizer_id")
    op.execute(
        "ALTER INDEX IF EXISTS ix_events_owner_id RENAME TO ix_events_organizer_id"
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.execute(
        "ALTER INDEX IF EXISTS ix_events_organizer_id RENAME TO ix_events_owner_id"
    )
    op.alter_column("events", "organizer_id", new_column_name="owner_id")
