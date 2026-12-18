"""Booking mail via SMTP on servers or an existing gog session locally."""

import asyncio
import logging
import smtplib
import ssl
import tempfile
from datetime import datetime
from email.message import EmailMessage
from pathlib import Path

from api.ics import booking_uid, build_ics, google_calendar_template_url
from env.gcal import env as cal_env
from env.mail import env as mail_env
from env.stripe import env as stripe_env

logger = logging.getLogger(__name__)


def _message(sender, to, subject, body, ics_content, ics_filename):
    msg = EmailMessage()
    msg["From"] = sender
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    if ics_content:
        msg.add_attachment(
            ics_content.encode("utf-8"),
            maintype="text",
            subtype="calendar",
            filename=ics_filename,
            params={"method": "PUBLISH"},
        )
    return msg


def _send_smtp(
    to: str,
    subject: str,
    body: str,
    ics_content: str | None = None,
    ics_filename: str = "termin.ics",
) -> None:
    if not mail_env.smtp_from:
        raise ValueError("SMTP_FROM is required when SMTP_HOST is configured")
    msg = _message(mail_env.smtp_from, to, subject, body, ics_content, ics_filename)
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


async def _send(
    to: str,
    subject: str,
    body: str,
    *,
    ics_content: str | None = None,
    ics_filename: str = "termin.ics",
) -> None:
    if mail_env.gmail_api_enabled:
        from .google_api import send_mail
        if not cal_env.booking_notify_email:
            raise ValueError("Set BOOKING_NOTIFY_EMAIL to the authorized Gmail address")
        await send_mail(_message(cal_env.booking_notify_email, to, subject, body, ics_content, ics_filename))
        return
    if mail_env.smtp_host:
        await asyncio.to_thread(
            _send_smtp, to, subject, body, ics_content, ics_filename
        )
        return
    args = ["gog", "mail", "send", "--to", to, "--subject", subject, "--body", body]
    attachment: str | None = None
    if ics_content:
        with tempfile.NamedTemporaryFile("w", suffix=".ics", encoding="utf-8", delete=False) as f:
            f.write(ics_content)
            attachment = f.name
        args.extend(["--attach", attachment])
    try:
        proc = await asyncio.create_subprocess_exec(
            *args, "-y", "--no-input",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        _, err = await proc.communicate()
        if proc.returncode != 0:
            raise RuntimeError(f"gog mail send failed: {err.decode().strip()}")
    finally:
        if attachment:
            Path(attachment).unlink(missing_ok=True)


async def send_booking_mails(
    guest_name: str,
    guest_email: str,
    start_iso: str,
    end_iso: str,
    cancel_token: str,
    cancelled: bool = False,
    answers: dict | None = None,
    video_url: str | None = None,
    trainer_name: str | None = None,
    event_title: str = "Termin",
    booking_id: str | None = None,
    location: str = "",
) -> bool:
    """Notify guest and owner independently. Return whether the guest send succeeded."""
    state = "STORNIERT" if cancelled else "BESTAETIGT"
    subject = f"[{state}] {event_title}: {guest_name} — {start_iso}"
    answers_block = ""
    if answers:
        lines = "\n".join(f"- {k}: {v}" for k, v in answers.items())
        answers_block = f"\nAngaben des Gasts:\n{lines}\n"
    video_block = f"\nVideo-Call: {video_url}\n" if video_url and not cancelled else ""
    trainer_block = f"\nDein Trainer: {trainer_name}\n" if trainer_name and not cancelled else ""
    location_block = f"\nOrt: {location}\n" if location and not cancelled else ""
    calendar_links = ""
    ics_content: str | None = None
    ics_filename = "termin.ics"
    if not cancelled and booking_id:
        start = datetime.fromisoformat(start_iso)
        end = datetime.fromisoformat(end_iso)
        manage_url = f"{stripe_env.app_base_url.rstrip('/')}/t/{cancel_token}"
        summary = f"{event_title} — {guest_name}"
        details = f"Termin verwalten: {manage_url}"
        if video_url:
            details += f"\nVideo: {video_url}"
        google_url = google_calendar_template_url(
            title=summary,
            start=start,
            end=end,
            details=details,
            location=video_url or location,
        )
        calendar_links = (
            "\nKalenderdatei (.ics) ist angehängt.\n"
            f"Zu Google Kalender hinzufügen: {google_url}\n"
        )
        ics_content = build_ics(
            uid=booking_uid(booking_id),
            summary=summary,
            description=details,
            location=video_url or location,
            start=start,
            end=end,
            url=manage_url,
        )
        ics_filename = f"kalenda-{booking_id[:8]}.ics"
    body = (
        f"Hallo {guest_name},\n\n"
        f"dein Termin ist {state}: {start_iso} bis {end_iso}.\n"
        f"{trainer_block}"
        f"{answers_block}"
        f"{video_block}"
        f"{location_block}"
        f"{calendar_links}"
        f"Termin ändern oder stornieren: {stripe_env.app_base_url.rstrip('/')}/t/{cancel_token}\n"
    )
    guest_sent = False
    try:
        await _send(guest_email, subject, body, ics_content=ics_content, ics_filename=ics_filename)
        guest_sent = True
    except Exception:
        logger.warning("guest booking mail failed (%s)", booking_id, exc_info=True)
    if cal_env.booking_notify_email and (
        cal_env.booking_notify_email.casefold() != guest_email.casefold() or not guest_sent
    ):
        try:
            await _send(
                cal_env.booking_notify_email, subject, body,
                ics_content=ics_content, ics_filename=ics_filename,
            )
        except Exception:
            logger.warning("owner booking mail failed (%s)", booking_id, exc_info=True)
    return guest_sent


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
