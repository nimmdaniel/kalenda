import db.models  # noqa: F401
from db import metadata


def test_host_branding_table_registered() -> None:
    assert "host_branding" in metadata.tables
    cols = {c.name for c in metadata.tables["host_branding"].columns}
    assert {"display_name", "accent_color", "trainer_id", "logo_url"} <= cols