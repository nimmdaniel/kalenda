"""Video-conference settings for bookings (epic #17).

``video_provider`` picks how a meeting link is produced: ``none`` (default), ``meet`` and ``zoom``
create a conference on the Google Calendar event (gcal backend only, via ``gog --with-meet`` /
``--with-zoom``), and ``link`` uses a static URL — per event type (``event_type.video_link``) or
the global ``default_video_link`` (e.g. a WhatsApp click-to-chat or a fixed Zoom room). With the
calcurse backend only ``none``/``link`` apply; meet/zoom fall back to the static link if set.
"""

from env._base import BaseEnv


class Env(BaseEnv):
    video_provider: str = "none"  # none | meet | zoom | link
    default_video_link: str = ""


env = Env()
