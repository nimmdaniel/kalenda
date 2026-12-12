"""Outgoing mail via the ``gog`` CLI (the user's Gmail) — booking confirmations and notices."""

import asyncio
import logging

from env.gcal import env as cal_env

logger = logging.getLogger(__name__)


async def _send(to: str, subject: str, body: str) -> None:
    proc = await asyncio.create_subprocess_exec(
        "gog", "mail", "send",
        "--to", to,
        "--subject", subject,
        "--body", body,
        "-y", "--no-input",
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    _, err = await proc.communicate()
    if proc.returncode != 0:
        raise RuntimeError(f"gog mail send failed: {err.decode().strip()}")


async def send_booking_mails(guest_name: str, guest_email: str, start_iso: str, end_iso: str, cancel_token: str, cancelled: bool = False) -> None:
    """Confirmation to the guest + notification to Daniel. Failures are logged, never raised:
    a mail problem must not break the booking itself."""
    state = "STORNIERT" if cancelled else "BESTAETIGT"
    subject = f"[{state}] Termin: {guest_name} — {start_iso}"
    body = (
        f"Hallo {guest_name},\n\n"
        f"dein Termin ist {state}: {start_iso} bis {end_iso}.\n\n"
        f"Storno-Link: /api/booking/bookings/{cancel_token}/cancel\n"
    )
    try:
        await _send(guest_email, subject, body)
        if cal_env.booking_notify_email:
            await _send(cal_env.booking_notify_email, subject, body)
    except Exception:
        logger.exception("booking mail failed", extra={"guest": guest_email, "cancelled": cancelled})
