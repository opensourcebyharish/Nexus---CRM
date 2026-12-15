import smtplib
from email.message import EmailMessage
from app.core.config import settings


def send_crm_email(to_email: str, subject: str, body: str) -> tuple[bool, bool, str]:
    """
    Send an email via configured SMTP.
    Returns (sent, configured, message).
    Never simulates success if SMTP is unconfigured.
    """
    if not settings.is_smtp_configured:
        return (
            False,
            False,
            "SMTP integration is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASSWORD in your environment to enable email delivery.",
        )

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = to_email
    msg.set_content(body)

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True, True, f"Email successfully sent to {to_email}."
    except Exception as exc:
        return False, True, f"Failed to send email via SMTP: {exc}"
