"""Payments API: the Stripe webhook that marks bookings paid (epic #19).

Public by declaration — Stripe calls it without a caller account; authenticity comes from the
``Stripe-Signature`` HMAC check in the router, not from a token. Paths hang off ``/api/payments``.
"""

from fastapi import params

segment = "payments"

dependencies: tuple[params.Depends, ...] = ()
