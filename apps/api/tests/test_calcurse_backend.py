"""Integration with the same calcurse binary used in standalone Docker."""
import asyncio
import shutil
from datetime import datetime, timezone

import pytest

from api.calcurse_backend import create_event, delete_event, freebusy


@pytest.mark.skipif(shutil.which("calcurse") is None, reason="calcurse is not installed")
def test_calendar_roundtrip_preserves_instants_and_releases_slot(tmp_path, monkeypatch):
    import time

    monkeypatch.setenv("TZ", "Europe/Vienna")
    time.tzset()
    try:
        async def run():
            start = datetime(2030, 1, 20, 9, tzinfo=timezone.utc)
            end = start.replace(minute=30)
            window = (start.replace(hour=0), end.replace(hour=23))
            data_dir = str(tmp_path)
            uid, _ = await create_event("Probe, Termin", "Erste Zeile\nZweite Zeile", start, end, "guest@example.org", data_dir=data_dir)
            slots = await freebusy(*window, data_dir)
            assert [(s.start, s.end) for s in slots] == [(start, end)]
            await delete_event(uid, data_dir)
            assert await freebusy(*window, data_dir) == []

        asyncio.run(run())
    finally:
        monkeypatch.undo()
        time.tzset()
