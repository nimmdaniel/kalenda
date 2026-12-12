"""Stripe helpers (epic #19): Checkout Sessions via the REST API and webhook signature checks.

No Stripe SDK — ``create_checkout_session`` posts form-encoded to ``api.stripe.com`` with httpx,
and :func:`verify_webhook_signature` implements the ``Stripe-Signature`` scheme (HMAC-SHA256 over
``"{t}.{payload}"``) itself, so the webhook router needs no extra dependency either.
"""

import hashlib
import hmac
import json
import time
from typing import Any

import httpx
from fastapi import HTTPException

from env.stripe import env as stripe_env

STRIPE_API = "https://api.stripe.com/v1"
SIGNATURE_TOLERANCE_SECONDS = 300


async def create_checkout_session(
    *,
    booking_id: str,
    event_type_slug: str,
    title: str,
    price_cents: int,
    guest_email: str,
) -> tuple[str, str]:
    """Create a Stripe Checkout Session for a paid booking; returns (session_id, checkout_url)."""
    success_url = f"{stripe_env.app_base_url.rstrip('/')}/b/{event_type_slug}?paid=1&session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{stripe_env.app_base_url.rstrip('/')}/b/{event_type_slug}"
    data = {
        "mode": "payment",
        "customer_email": guest_email,
        "success_url": success_url,
        "cancel_url": cancel_url,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": stripe_env.stripe_currency,
        "line_items[0][price_data][unit_amount]": str(price_cents),
        "line_items[0][price_data][product_data][name]": title,
        "metadata[booking_id]": booking_id,
    }
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            f"{STRIPE_API}/checkout/sessions",
            data=data,
            headers={"Authorization": f"Bearer {stripe_env.stripe_secret_key}"},
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail=f"stripe checkout session failed: {resp.text[:200]}")
    body = resp.json()
    return body["id"], body["url"]


def verify_webhook_signature(payload: bytes, signature_header: str) -> dict[str, Any]:
    """Verify the ``Stripe-Signature`` header and return the decoded event.

    Raises 400 on a malformed header, a stale timestamp or a bad signature; 503 when no webhook
    secret is configured (fail closed, like the admin token).
    """
    if not stripe_env.stripe_webhook_secret:
        raise HTTPException(status_code=503, detail="stripe webhook not configured")
    try:
        parts = dict(p.split("=", 1) for p in signature_header.split(","))
        timestamp = int(parts["t"])
        signatures = [v for k, v in parts.items() if k == "v1"]
    except (ValueError, KeyError):
        raise HTTPException(status_code=400, detail="malformed Stripe-Signature header")
    if not signatures:
        raise HTTPException(status_code=400, detail="no v1 signature in header")
    if abs(time.time() - timestamp) > SIGNATURE_TOLERANCE_SECONDS:
        raise HTTPException(status_code=400, detail="webhook timestamp outside tolerance")
    signed_payload = f"{timestamp}.".encode() + payload
    expected = hmac.new(stripe_env.stripe_webhook_secret.encode(), signed_payload, hashlib.sha256).hexdigest()
    if not any(hmac.compare_digest(expected, sig) for sig in signatures):
        raise HTTPException(status_code=400, detail="webhook signature mismatch")
    return json.loads(payload)
