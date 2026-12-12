import os
import base64
import smtplib
import requests
from typing import Optional
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.base import MIMEBase
from email import encoders

class EmailConfig:
    SMTP_SERVER = os.getenv("SMTP_SERVER")
    SMTP_PORT = int(os.getenv("SMTP_PORT", 587))
    EMAIL_SENDER = os.getenv("EMAIL_SENDER")
    EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD")

def _send_with_brevo(api_key: str, subject: str, body_html: str, recipient: str, attachment_path: Optional[str]):
    """Send through Brevo's HTTPS API (port 443). Used online, where hosts
    like Render's free plan block normal email (SMTP) ports."""
    sender = os.getenv("EMAIL_SENDER")
    if not sender:
        print("EMAIL_SENDER is missing (must be the sender address verified in Brevo). Skipping email.")
        return False
    payload = {
        "sender": {"email": sender, "name": os.getenv("EMAIL_SENDER_NAME", "AFRS_System")},
        "to": [{"email": recipient}],
        "subject": subject,
        "htmlContent": body_html,
    }
    if attachment_path and os.path.exists(attachment_path):
        with open(attachment_path, "rb") as f:
            payload["attachment"] = [{
                "content": base64.b64encode(f.read()).decode("ascii"),
                "name": os.path.basename(attachment_path),
            }]
    try:
        response = requests.post(
            "https://api.brevo.com/v3/smtp/email",
            json=payload,
            headers={"api-key": api_key, "accept": "application/json"},
            timeout=30,
        )
        if response.status_code >= 300:
            print(f"Failed to send email via Brevo ({response.status_code}): {response.text[:300]}")
            return False
        print(f"Email sent successfully to {recipient} (via Brevo)!")
        return True
    except Exception as e:
        print(f"Failed to send email via Brevo. Error: {e}")
        return False


def send_email(subject: str, body_html: str, recipient: str, attachment_path: Optional[str] = None):
    # Online: if a Brevo API key is set, send over HTTPS instead of SMTP.
    brevo_key = os.getenv("BREVO_API_KEY")
    if brevo_key:
        return _send_with_brevo(brevo_key, subject, body_html, recipient, attachment_path)

    if not all([EmailConfig.SMTP_SERVER, EmailConfig.SMTP_PORT, EmailConfig.EMAIL_SENDER, EmailConfig.EMAIL_PASSWORD]):
        print("Email configuration is missing. Skipping email.")
        return False

    try:
        msg = MIMEMultipart()
        
        assert EmailConfig.SMTP_SERVER is not None, "SMTP_SERVER not configured"
        assert EmailConfig.EMAIL_SENDER is not None, "EMAIL_SENDER not configured"
        assert EmailConfig.EMAIL_PASSWORD is not None, "EMAIL_PASSWORD not configured"
        msg['From'] = EmailConfig.EMAIL_SENDER
        msg['To'] = recipient
        msg['Subject'] = subject
        msg.attach(MIMEText(body_html, 'html'))

        if attachment_path and os.path.exists(attachment_path):
            with open(attachment_path, "rb") as attachment:
                part = MIMEBase("application", "octet-stream")
                part.set_payload(attachment.read())
            encoders.encode_base64(part)
            filename = os.path.basename(attachment_path)
            part.add_header("Content-Disposition", f"attachment; filename= {filename}")
            msg.attach(part)
        
        with smtplib.SMTP(EmailConfig.SMTP_SERVER, EmailConfig.SMTP_PORT) as server:
            server.starttls()
            server.login(EmailConfig.EMAIL_SENDER, EmailConfig.EMAIL_PASSWORD)
            server.send_message(msg)
            print(f"Email sent successfully to {recipient}!")
        
        return True
    except Exception as e:
        print(f"Failed to send email. Error: {e}")
        return False