"""Switch for the demo instance.

``DEMO_MODE`` gates ``python -m api.seed --reset``. Empty or false means the reset
command deletes nothing, so a nightly cron on a real host is a no-op until the
switch is turned on.
"""

from env._base import BaseEnv


class Env(BaseEnv):
    demo_mode: bool = False
    # Production hosts set this so `make seed` refuses. Empty is the local demo.
    kalenda_production: bool = False


env = Env()
