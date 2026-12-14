"""Booking mail via SMTP on servers or an existing gog session locally."""

import asyncio
import logging
import smtplib
import ssl
from email.message import EmailMessage

from env.gcal import env as cal_env
from env.mail import env as mail_env
from env.stripe import env as stripe_env

logger = logging.getLogger(__name__)


def _send_smtp(to: str, subject: str, body: str) -> None:
    if not mail_env.smtp_from:
        raise ValueError("SMTP_FROM is required when SMTP_HOST is configured")
    msg = EmailMessage()
    msg["From"] = mail_env.smtp_from
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    tls = ssl.create_default_context()
    if mail_env.smtp_implicit_tls:
        connection = smtplib.SMTP_SSL(mail_env.smtp_host, mail_env.smtp_port, timeout=10, context=tls)
    else:
        connection = smtplib.SMTP(mail_env.smtp_host, mail_env.smtp_port, timeout=10)
    with connection as smtp:
        if not mail_env.smtp_implicit_tls:
            smtp.starttls(context=tls)
        if mail_env.smtp_username:
            smtp.login(mail_env.smtp_username, mail_env.smtp_password)
        smtp.send_message(msg)


async def _send(to: str, subject: str, body: str) -> None:
    if mail_env.smtp_host:
        await asyncio.to_thread(_send_smtp, to, subject, body)
        return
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


async def send_booking_mails(guest_name: str, guest_email: str, start_iso: str, end_iso: str, cancel_token: str, cancelled: bool = False, answers: dict | None = None, video_url: str | None = None, trainer_name: str | None = None) -> None:
    """Confirmation to the guest + notification to Daniel. Failures are logged, never raised:
    a mail problem must not break the booking itself."""
    state = "STORNIERT" if cancelled else "BESTAETIGT"
    subject = f"[{state}] Termin: {guest_name} — {start_iso}"
    answers_block = ""
    if answers:
        lines = "\n".join(f"- {k}: {v}" for k, v in answers.items())
        answers_block = f"\nAngaben des Gasts:\n{lines}\n"
    video_block = f"\nVideo-Call: {video_url}\n" if video_url and not cancelled else ""
    trainer_block = f"\nDein Trainer: {trainer_name}\n" if trainer_name and not cancelled else ""
    body = (
        f"Hallo {guest_name},\n\n"
        f"dein Termin ist {state}: {start_iso} bis {end_iso}.\n"
        f"{trainer_block}"
        f"{answers_block}"
        f"{video_block}"
        f"Termin ändern oder stornieren: {stripe_env.app_base_url.rstrip('/')}/t/{cancel_token}\n"
    )
    try:
        await _send(guest_email, subject, body)
        if cal_env.booking_notify_email:
            await _send(cal_env.booking_notify_email, subject, body)
    except Exception:
        logger.exception("booking mail failed", extra={"guest": guest_email, "cancelled": cancelled})


async def send_waitlist_mail(guest_email: str, guest_name: str, event_title: str, slot_date: str, booking_url: str) -> None:
    """Notify a waitlisted guest that a slot freed up (epic #21). Logged, never raised."""
    subject = f"Freier Termin: {event_title} am {slot_date}"
    body = (
        f"Hallo {guest_name or guest_email},\n\n"
        f"ein Termin ({event_title}) am {slot_date} ist soeben freigeworden.\n"
        f"Schnell sein: {booking_url}\n"
    )
    try:
        await _send(guest_email, subject, body)
    except Exception:
        logger.exception("waitlist mail failed", extra={"guest": guest_email})


async def send_reminder_mail(guest_name: str, guest_email: str, start_iso: str, end_iso: str, hours_before: int, video_url: str | None = None) -> None:
    """Reminder mail to the guest (epic #18). Failures are logged, never raised."""
    subject = f"[ERINNERUNG] Termin in {hours_before} h: {start_iso}"
    video_block = f"\nVideo-Call: {video_url}\n" if video_url else ""
    body = (
        f"Hallo {guest_name},\n\n"
        f"dein Termin ist in {hours_before} Stunden: {start_iso} bis {end_iso}.\n"
        f"{video_block}"
    )
    try:
        await _send(guest_email, subject, body)
    except Exception:
        logger.exception("reminder mail failed", extra={"guest": guest_email, "start": start_iso})
