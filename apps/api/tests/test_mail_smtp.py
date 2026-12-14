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
        asyncio.run(mail.send_booking_mails("Test", "guest@example.test", "start", "end", "test-token"))
        assert [call[0] for call in smtp.method_calls] == ["starttls", "login", "send_message"]
        msg = smtp.send_message.call_args.args[0]
        assert msg["To"] == "guest@example.test"
        assert "https://booking.example.test/t/test-token" in msg.get_content()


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
