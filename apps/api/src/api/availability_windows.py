"""Weekly windows plus per-date overrides.

A ``closed`` override blocks that calendar day. A ``custom`` override replaces the weekly
windows for that day. Dates are the business-timezone calendar, Monday = 0 in weekly windows.
"""

from datetime import date, datetime, time

from db.models.booking import EventType


def windows_for_day(event_type: EventType, day: date) -> list[tuple[time, time]] | None:
    """Windows for one day. ``None`` means the day is blocked."""
    iso = day.isoformat()
    for raw in event_type.date_overrides or []:
        if str(raw.get("date")) != iso:
            continue
        kind = raw.get("kind")
        if kind == "closed":
            return None
        if kind == "custom":
            return [
                (time.fromisoformat(window["start"]), time.fromisoformat(window["end"]))
                for window in (raw.get("windows") or [])
            ]
    spans: list[tuple[time, time]] = []
    for window in event_type.weekly_windows or []:
        if int(window["day"]) == day.weekday():
            spans.append((time.fromisoformat(window["start"]), time.fromisoformat(window["end"])))
    return spans


def slot_inside(event_type: EventType, local_start: datetime, local_end: datetime) -> bool:
    """True when the slot sits inside one window on a single, open day."""
    if local_start.date() != local_end.date():
        return False
    windows = windows_for_day(event_type, local_start.date())
    if not windows:
        return False
    start_t = local_start.time()
    end_t = local_end.time()
    return any(window_start <= start_t and end_t <= window_end for window_start, window_end in windows)
