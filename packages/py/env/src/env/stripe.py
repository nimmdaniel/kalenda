"""Stripe payment settings (epic #19).

``stripe_secret_key`` enables paid bookings (Checkout Session via the Stripe API, called with
httpx — no extra SDK). ``stripe_webhook_secret`` verifies the ``Stripe-Signature`` header on
``/api/payments/webhook`` (from ``stripe listen`` locally or the dashboard endpoint in prod).
``app_base_url`` builds the success/cancel URLs back to the web app. With no secret key set,
payments are off and only free (``price_cents`` null/0) event types are bookable.
"""

from env._base import BaseEnv


class Env(BaseEnv):
    stripe_secret_key: str = ""
    stripe_public_key: str = ""
    stripe_webhook_secret: str = ""
    stripe_currency: str = "eur"
    app_base_url: str = "http://localhost:3001"

    @property
    def stripe_enabled(self) -> bool:
        return bool(self.stripe_secret_key)


env = Env()
