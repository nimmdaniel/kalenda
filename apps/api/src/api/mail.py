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


def _send_smtp(to: str, subject: str, body: str, ics_body: str | None = None) -> None:
    if not mail_env.smtp_from:
        raise ValueError("SMTP_FROM is required when SMTP_HOST is configured")
    msg = EmailMessage()
    msg["From"] = mail_env.smtp_from
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    if ics_body:
        msg.add_attachment(
            ics_body.encode(),
            maintype="text",
            subtype="calendar",
            filename="termin.ics",
        )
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


async def _send(to: str, subject: str, body: str, ics_body: str | None = None) -> None:
    if mail_env.smtp_host:
        await asyncio.to_thread(_send_smtp, to, subject, body, ics_body)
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


def _utm_lines(answers: dict | None) -> str:
    if not answers:
        return ""
    keys = ("utm_source", "utm_medium", "utm_campaign")
    lines = [f"- {key}: {answers[key]}" for key in keys if answers.get(key)]
    return ("\nKanal:\n" + "\n".join(lines) + "\n") if lines else ""


def _other_answers(answers: dict | None) -> str:
    if not answers:
        return ""
    skip = {"utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_id", "fbclid", "gclid"}
    lines = [f"- {key}: {value}" for key, value in answers.items() if key not in skip and value]
    return ("\nAngaben:\n" + "\n".join(lines) + "\n") if lines else ""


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
    event_title: str = "",
    host_email: str = "",
    guest_phone: str | None = None,
    notes: str = "",
    ics_body: str | None = None,
    follow_up_title: str = "",
    follow_up_url: str = "",
) -> None:
    """Confirmation to the guest and a full copy to the host.

    Failures are logged, never raised: a mail problem must not break the booking.
    Without SMTP the host text is written to the log. The admin list keeps the same data.
    SMTP attaches the ICS file. Every mail also links the public ICS download.
    """
    base = stripe_env.app_base_url.rstrip("/")
    manage = f"{base}/t/{cancel_token}" if base else f"/t/{cancel_token}"
    ics_link = f"{base}/api/public/bookings/{cancel_token}/ics" if base else f"/api/public/bookings/{cancel_token}/ics"
    title = event_title or "Termin"
    state = "abgesagt" if cancelled else "bestätigt"
    subject = f"Termin {state}: {title} — {guest_name}"
    video_block = f"\nVideo-Call: {video_url}\n" if video_url and not cancelled else ""
    trainer_block = f"\nTrainer: {trainer_name}\n" if trainer_name and not cancelled else ""
    follow_block = ""
    if follow_up_url and follow_up_title and not cancelled:
        follow_block = f"\nWenn du weitermachen willst: {follow_up_title}.\n{follow_up_url}\n"
    guest_body = (
        f"Hallo {guest_name},\n\n"
        f"dein Termin ({title}) ist {state}: {start_iso} bis {end_iso}.\n"
        f"{trainer_block}"
        f"{video_block}"
        f"Kalenderdatei: {ics_link}\n"
        f"Termin ändern oder stornieren: {manage}\n"
        f"{follow_block}"
    )
    host_body = (
        f"Buchung {state}.\n\n"
        f"Terminart: {title}\n"
        f"Zeit: {start_iso} bis {end_iso}\n"
        f"Gast: {guest_name}\n"
        f"E-Mail: {guest_email}\n"
        f"Telefon: {guest_phone or '—'}\n"
        f"Notizen: {notes or '—'}\n"
        f"{_utm_lines(answers)}"
        f"{_other_answers(answers)}"
        f"{video_block}"
        f"Kalenderdatei: {ics_link}\n"
        f"Verwalten: {manage}\n"
    )
    host = (host_email or cal_env.booking_notify_email or "").strip()
    if host.endswith("@localhost"):
        host = ""
    if not mail_env.smtp_host:
        logger.warning(
            "SMTP_HOST ist leer. Ohne SMTP bleibt dieser Text das Fallback (Admin zeigt dieselben Daten):\n%s",
            host_body,
        )
    try:
        await _send(guest_email, subject, guest_body, None if cancelled else ics_body)
    except Exception:
        logger.exception("guest booking mail failed", extra={"guest": guest_email, "cancelled": cancelled})
        logger.warning("Gast-Mail fehlgeschlagen. Host-Text:\n%s", host_body)
    if not host:
        logger.warning("Kein Host-Empfänger (BOOKING_NOTIFY_EMAIL). Buchungsdaten:\n%s", host_body)
        return
    try:
        await _send(host, subject, host_body, None if cancelled else ics_body)
    except Exception:
        logger.exception("host booking mail failed", extra={"host": host, "cancelled": cancelled})
        logger.warning("Host-Mail fehlgeschlagen. Buchungsdaten:\n%s", host_body)


async def send_follow_up_host_mail(
    *,
    guest_name: str,
    guest_email: str,
    event_title: str,
    when: str,
    follow_up_title: str,
    follow_up_url: str,
) -> None:
    """Host-only reminder to offer the next appointment. Never sent to the guest."""
    host = (cal_env.booking_notify_email or "").strip()
    subject = f"Folgeangebot anbieten: {guest_name}"
    body = (
        f"Folgeangebot anbieten.\n\n"
        f"Gratis-Termin: {event_title}\n"
        f"Zeit: {when}\n"
        f"Gast: {guest_name}\n"
        f"E-Mail: {guest_email}\n"
        f"Angebot: {follow_up_title}\n"
        f"Buchungslink: {follow_up_url}\n"
    )
    if not host or host.endswith("@localhost"):
        logger.warning("Folgeangebot ohne Host-Empfänger. Text:\n%s", body)
        return
    try:
        await _send(host, subject, body)
    except Exception:
        logger.exception("follow-up host mail failed", extra={"host": host})
        logger.warning("Host-Erinnerung nicht gesendet. Text:\n%s", body)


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
