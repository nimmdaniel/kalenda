"""Internal hooks for booking lifecycle (Epic 13 → Phase 4 mail)."""

import logging

logger = logging.getLogger(__name__)


def booking_created(
    *,
    booking_id: str,
    event_type_slug: str,
    guest_email: str,
    start_iso: str,
) -> None:
    logger.info(
        "booking.created id=%s slug=%s guest=%s start=%s",
        booking_id,
        event_type_slug,
        guest_email,
        start_iso,
    )


def booking_cancelled(
    *,
    booking_id: str,
    event_type_slug: str,
    guest_email: str,
    reason: str | None,
) -> None:
    logger.info(
        "booking.cancelled id=%s slug=%s guest=%s reason=%s",
        booking_id,
        event_type_slug,
        guest_email,
        (reason or "")[:200],
    )