"""Google Calendar + booking settings for the kalenda booking API.

``gcal_service_account_file`` points at the downloaded service-account JSON; the calendar id is
``primary`` for the account's own calendar. The timezone drives slot computation on the public
booking page.
"""

from env._base import BaseEnv


class Env(BaseEnv):
    # "calcurse" (default) writes events to the local calcurse; "gcal" uses Google Calendar via
    # the gog CLI (existing login) and still reads calcurse for busy times.
    calendar_backend: str = "calcurse"
    calcurse_data_dir: str = ""
    gcal_calendar_id: str = "primary"
    gcal_timezone: str = "Europe/Vienna"
    booking_slot_step_minutes: int = 30
    # Where booking notifications are sent in addition to the guest (empty = guest only).
    booking_notify_email: str = ""
    # One host mail after a past free booking, with the next-offer link. Never writes the guest.
    follow_up_host_mail: bool = False


env = Env()
