"""Admin access for the booking API.

``admin_token`` guards the ``/api/admin`` route group (Bearer token). Empty means no admin access
at all — the check fails closed.
"""

from env._base import BaseEnv


class Env(BaseEnv):
    admin_token: str = ""


env = Env()
