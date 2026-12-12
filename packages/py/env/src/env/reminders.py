"""Reminder settings (epic #18): mails sent X minutes before a confirmed booking.

``reminder_offsets_minutes`` is a comma-separated list of offsets in minutes before the start
(default: 24h and 1h). The scanner polls every ``reminder_poll_seconds`` (default 15 min) and
de-duplicates via ``booking.reminder_sent``. ``reminders_enabled=false`` turns it off.
"""

from env._base import BaseEnv


class Env(BaseEnv):
    reminders_enabled: bool = True
    reminder_offsets_minutes: str = "1440,60"
    reminder_poll_seconds: int = 900

    def offsets(self) -> list[int]:
        try:
            return sorted({int(x.strip()) for x in self.reminder_offsets_minutes.split(",") if x.strip()}, reverse=True)
        except ValueError:
            return [1440, 60]


env = Env()
