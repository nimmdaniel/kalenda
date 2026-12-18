import asyncio
from unittest.mock import patch

from api import mail


def test_smtp_confirmation_uses_tls_and_public_cancel_url(monkeypatch):
    monkeypatch.setattr(mail.mail_env, "smtp_host", "mail.example.test")
    monkeypatch.setattr(mail.mail_env, "smtp_from", "kalenda@example.test")
    monkeypatch.setattr(mail.mail_env, "smtp_username", "kalenda@example.test")
    monkeypatch.setattr(mail.mail_env, "smtp_password", "test-password")
    monkeypatch.setattr(mail.mail_env, "smtp_implicit_tls", False)
    monkeypatch.setattr(mail.stripe_env, "app_base_url", "https://booking.example.test")
    monkeypatch.setattr(mail.cal_env, "booking_notify_email", "")
    with patch.object(mail.smtplib, "SMTP") as smtp_factory:
        smtp = smtp_factory.return_value.__enter__.return_value
        sent = asyncio.run(
            mail.send_booking_mails(
                "Test",
                "guest@example.test",
                "2026-12-20T09:00:00+00:00",
                "2026-12-20T09:30:00+00:00",
                "test-token",
                event_title="Gym-Check",
                location="Teststudio",
                booking_id="12345678-abcd-efab-cdef-1234567890ab",
            )
        )
        assert sent is True
        assert [call[0] for call in smtp.method_calls] == ["starttls", "login", "send_message"]
        msg = smtp.send_message.call_args.args[0]
        assert msg["To"] == "guest@example.test"
        body = msg.get_body(preferencelist=("plain",)).get_content()
        assert "https://booking.example.test/t/test-token" in body
        assert "Zu Google Kalender hinzufügen:" in body
        assert "Ort: Teststudio" in body
        attachment, = list(msg.iter_attachments())
        assert attachment.get_filename() == "kalenda-12345678.ics"
        assert "UID:12345678-abcd-efab-cdef-1234567890ab@kalenda" in attachment.get_content()
        assert "LOCATION:Teststudio" in attachment.get_content()


def test_implicit_tls_does_not_repeat_starttls(monkeypatch):
    monkeypatch.setattr(mail.mail_env, "smtp_host", "mail.example.test")
    monkeypatch.setattr(mail.mail_env, "smtp_port", 465)
    monkeypatch.setattr(mail.mail_env, "smtp_from", "kalenda@example.test")
    monkeypatch.setattr(mail.mail_env, "smtp_implicit_tls", True)
    monkeypatch.setattr(mail.mail_env, "smtp_username", "")
    with patch.object(mail.smtplib, "SMTP_SSL") as smtp_factory:
        mail._send_smtp("guest@example.test", "Termin", "Test")
        assert smtp_factory.call_args.args == ("mail.example.test", 465)
        smtp = smtp_factory.return_value.__enter__.return_value
        smtp.starttls.assert_not_called()
        smtp.send_message.assert_called_once()

def test_owner_is_notified_even_if_guest_mail_fails(monkeypatch):
    guest = "guest@example.test"
    owner = "owner@example.test"
    recipients = []

    async def send(recipient, *_args, **_kwargs):
        recipients.append(recipient)
        if recipient == guest:
            raise RuntimeError("guest rejected")

    monkeypatch.setattr(mail.cal_env, "booking_notify_email", owner)
    monkeypatch.setattr(mail, "_send", send)
    assert asyncio.run(
        mail.send_booking_mails(
            "Testgast", guest, "2026-12-20T09:00:00+00:00", "2026-12-20T09:30:00+00:00", "token"
        )
    ) is False
    assert recipients == [guest, owner]
