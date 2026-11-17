import smtplib
import ssl
import json
import secrets
import time
import base64
import urllib.request
import urllib.parse
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from app.core.config import settings

# In-memory OTP storage: { identifier: { "otp": "123456", "expires_at": float, "attempts": 0 } }
_OTP_CACHE = {}
OTP_EXPIRY_SECONDS = 600  # 10 minutes
MAX_ATTEMPTS = 5

def generate_otp() -> str:
    """Generate a cryptographically secure 6-digit OTP."""
    return f"{secrets.randbelow(900000) + 100000}"

def store_otp(identifier: str, otp: str):
    """Store generated OTP with expiry timestamp."""
    key = identifier.lower().strip()
    _OTP_CACHE[key] = {
        "otp": otp,
        "expires_at": time.time() + OTP_EXPIRY_SECONDS,
        "attempts": 0
    }
    print(f"[OTP SECURITY] Active OTP stored for '{key}' (Expires in 10m)")

def verify_stored_otp(identifier: str, entered_otp: str) -> tuple[bool, str]:
    """Verify OTP and manage rate-limiting and expiry."""
    key = identifier.lower().strip()
    record = _OTP_CACHE.get(key)
    
    if not record:
        return False, "OTP not found or expired. Please request a new one."
    
    if time.time() > record["expires_at"]:
        _OTP_CACHE.pop(key, None)
        return False, "OTP has expired. Please request a new code."
    
    if record["attempts"] >= MAX_ATTEMPTS:
        _OTP_CACHE.pop(key, None)
        return False, "Too many failed attempts. Please request a new code."
    
    if record["otp"] == entered_otp.strip():
        _OTP_CACHE.pop(key, None)  # Consume OTP
        print(f"[OTP SUCCESS] Verified OTP for '{key}'")
        return True, "Verification successful."
    
    record["attempts"] += 1
    remaining = MAX_ATTEMPTS - record["attempts"]
    return False, f"Invalid OTP code. {remaining} attempt(s) remaining."

def send_email_otp(recipient_email: str, otp: str, purpose: str = "verification") -> tuple[bool, str]:
    """
    Send OTP via Gmail SMTP over SSL (Port 465).
    """
    sender = settings.SMTP_USER
    password = settings.SMTP_PASSWORD
    from_name = settings.SMTP_FROM_NAME or "Rhynia Intelligence"

    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"{otp} is your {from_name} verification code"
    msg["From"] = f"{from_name} <{sender}>"
    msg["To"] = recipient_email

    # Plain text version
    text_content = f"""Hello,

Your verification code for {from_name} is: {otp}

This code will expire in 10 minutes. If you did not request this code, please ignore this email.

Best regards,
The {from_name} Team
"""

    # Rich HTML version
    html_content = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f8; margin: 0; padding: 24px; }}
    .container {{ max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 36px 32px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #e5e7eb; }}
    .logo {{ font-size: 24px; font-weight: 800; color: #16a34a; letter-spacing: -0.5px; margin-bottom: 20px; }}
    .title {{ font-size: 20px; font-weight: 700; color: #111827; margin: 0 0 12px; }}
    .desc {{ font-size: 15px; color: #4b5563; line-height: 1.5; margin: 0 0 24px; }}
    .otp-card {{ background: #f0fdf4; border: 2px dashed #86efac; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0; }}
    .otp-code {{ font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #15803d; font-family: 'Courier New', Courier, monospace; }}
    .note {{ font-size: 13px; color: #6b7280; line-height: 1.5; margin-top: 20px; }}
    .footer {{ font-size: 12px; color: #9ca3af; text-align: center; margin-top: 32px; border-top: 1px solid #f3f4f6; padding-top: 16px; }}
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">🌿 {from_name}</div>
    <div class="title">Verification Code</div>
    <div class="desc">Please use the following 6-digit one-time passcode (OTP) to complete your {purpose}.</div>
    <div class="otp-card">
      <div class="otp-code">{otp}</div>
    </div>
    <div class="note">⚠️ This code will expire in <strong>10 minutes</strong>. For your security, never share this OTP with anyone.</div>
    <div class="footer">© 2026 {from_name}. All rights reserved. Secure Automated Gateway.</div>
  </div>
</body>
</html>
"""

    msg.attach(MIMEText(text_content, "plain"))
    msg.attach(MIMEText(html_content, "html"))

    # Strategy 1: Mailjet HTTPS REST API v3.1 (Port 443 - High speed, 100% cloud delivery)
    if getattr(settings, "MAILJET_API_KEY", None) and getattr(settings, "MAILJET_SECRET_KEY", None):
        try:
            mj_creds = f"{settings.MAILJET_API_KEY}:{settings.MAILJET_SECRET_KEY}".encode("utf-8")
            mj_auth = base64.b64encode(mj_creds).decode("ascii")
            mj_sender = getattr(settings, "MAILJET_SENDER_EMAIL", None) or "zuhali@inboxtaken.com"
            mj_payload = json.dumps({
                "Messages": [
                    {
                        "From": {
                            "Email": mj_sender,
                            "Name": from_name
                        },
                        "To": [
                            {
                                "Email": recipient_email,
                                "Name": recipient_email.split("@")[0]
                            }
                        ],
                        "Subject": f"{otp} is your {from_name} verification code",
                        "TextPart": text_content,
                        "HTMLPart": html_content
                    }
                ]
            }).encode("utf-8")
            mj_req = urllib.request.Request(
                "https://api.mailjet.com/v3.1/send",
                data=mj_payload,
                headers={
                    "Authorization": f"Basic {mj_auth}",
                    "Content-Type": "application/json"
                },
                method="POST"
            )
            try:
                ssl_ctx = ssl.create_default_context()
            except Exception:
                ssl_ctx = ssl._create_unverified_context()

            try:
                mj_resp_obj = urllib.request.urlopen(mj_req, context=ssl_ctx, timeout=8)
            except Exception:
                mj_resp_obj = urllib.request.urlopen(mj_req, context=ssl._create_unverified_context(), timeout=8)

            with mj_resp_obj as mj_resp:
                mj_data = json.loads(mj_resp.read().decode("utf-8"))
                messages_status = mj_data.get("Messages", [{}])[0].get("Status")
                if messages_status == "success" or mj_resp.status in (200, 201):
                    store_otp(recipient_email, otp)
                    print(f"[Mailjet DISPATCH] Successfully delivered OTP email to {recipient_email}")
                    return True, "Email OTP sent successfully via Mailjet."
        except Exception as e_mj:
            print(f"[Mailjet API Notice] Failed: {e_mj}, attempting fallback...")

    # Strategy 2: SendPulse HTTPS REST API (Port 443 - High speed, 100% cloud delivery)
    if getattr(settings, "SENDPULSE_API_KEY", None):
        try:
            sp_payload = json.dumps({
                "email": {
                    "html": base64.b64encode(html_content.encode("utf-8")).decode("ascii"),
                    "text": text_content,
                    "subject": f"{otp} is your {from_name} verification code",
                    "from": {
                        "name": from_name,
                        "email": "devtest@sendpulseemail.com"
                    },
                    "to": [
                        {
                            "name": recipient_email.split("@")[0],
                            "email": recipient_email
                        }
                    ]
                }
            }).encode("utf-8")
            sp_req = urllib.request.Request(
                "https://api.sendpulse.com/smtp/emails",
                data=sp_payload,
                headers={
                    "Authorization": f"Bearer {settings.SENDPULSE_API_KEY}",
                    "Content-Type": "application/json"
                },
                method="POST"
            )
            try:
                ssl_ctx = ssl.create_default_context()
            except Exception:
                ssl_ctx = ssl._create_unverified_context()

            # Handle systems without root ca certs loaded
            try:
                sp_resp_obj = urllib.request.urlopen(sp_req, context=ssl_ctx, timeout=8)
            except Exception:
                sp_resp_obj = urllib.request.urlopen(sp_req, context=ssl._create_unverified_context(), timeout=8)

            with sp_resp_obj as sp_resp:
                sp_data = json.loads(sp_resp.read().decode("utf-8"))
                if sp_data.get("result") is True or sp_resp.status == 200:
                    store_otp(recipient_email, otp)
                    print(f"[SendPulse DISPATCH] Successfully delivered OTP email to {recipient_email}")
                    return True, "Email OTP sent successfully via SendPulse."
        except Exception as e_sp:
            print(f"[SendPulse API Notice] Failed: {e_sp}, attempting fallback...")

    # Strategy 2: Sendcorex HTTPS REST API (Port 443 - Bypasses Render cloud port blocks, 100% delivered to Gmail)
    if settings.SENDCOREX_API_KEY:
        try:
            req_data = json.dumps({
                "to": recipient_email,
                "from": settings.SENDCOREX_SENDER_EMAIL or "zuhali@inboxtaken.com",
                "senderName": settings.SENDCOREX_SENDER_NAME or "Zuhali AI",
                "subject": f"{otp} is your {from_name} verification code",
                "body": html_content
            }).encode("utf-8")
            api_req = urllib.request.Request(
                "https://mail.sendcorex.com/v3.0/send",
                data=req_data,
                headers={
                    "Authorization": settings.SENDCOREX_API_KEY,
                    "Content-Type": "application/json",
                    "User-Agent": "Zuhali-Backend/1.0"
                },
                method="POST"
            )
            with urllib.request.urlopen(api_req, timeout=8) as resp:
                resp_data = json.loads(resp.read().decode("utf-8"))
                if resp_data.get("success") or resp.status == 200:
                    store_otp(recipient_email, otp)
                    print(f"[Sendcorex DISPATCH] Successfully delivered OTP email to {recipient_email}")
                    return True, "Email OTP sent successfully via Sendcorex HTTPS."
        except Exception as e_scx:
            print(f"[Sendcorex API Notice] Failed: {e_scx}, attempting SMTP fallback...")

    # Strategy 2: Port 465 SSL
    try:
        context = ssl.create_default_context()
        with smtplib.SMTP_SSL(settings.SMTP_HOST, 465, context=context, timeout=10) as server:
            server.login(sender, password)
            server.sendmail(sender, recipient_email, msg.as_string())
        store_otp(recipient_email, otp)
        print(f"[SMTP DISPATCH] Successfully emailed OTP to {recipient_email} via Port 465 SSL")
        return True, "Email OTP sent successfully."
    except Exception as e1:
        print(f"[SMTP Port 465 Notice] {type(e1).__name__}: {e1}, attempting Port 587 STARTTLS fallback...")

    # Strategy 2: Port 587 STARTTLS (Default modern cloud submission port)
    try:
        context = ssl.create_default_context()
        with smtplib.SMTP(settings.SMTP_HOST, 587, timeout=10) as server:
            server.ehlo()
            server.starttls(context=context)
            server.ehlo()
            server.login(sender, password)
            server.sendmail(sender, recipient_email, msg.as_string())
        store_otp(recipient_email, otp)
        print(f"[SMTP DISPATCH] Successfully emailed OTP to {recipient_email} via Port 587 STARTTLS")
        return True, "Email OTP sent successfully."
    except Exception as e2:
        print(f"[SMTP Port 587 Failed] {type(e2).__name__}: {e2}")
        return False, f"Email delivery failed: {type(e2).__name__} ({str(e2)})"

def send_sms_otp(phone_number: str, otp: str) -> tuple[bool, str]:
    """
    Send OTP via Fast2SMS Bulk V2 API.
    """
    api_key = settings.FAST2SMS_API_KEY
    if not api_key:
        return False, "Fast2SMS API key not configured."

    clean_phone = "".join(filter(str.isdigit, phone_number))
    if clean_phone.startswith("91") and len(clean_phone) == 12:
        clean_phone = clean_phone[2:]
    
    if len(clean_phone) != 10:
        return False, "Please provide a valid 10-digit mobile number."

    url = "https://www.fast2sms.com/dev/bulkV2"
    payload = {
        "variables_values": otp,
        "route": "otp",
        "numbers": clean_phone
    }
    
    headers = {
        "authorization": api_key,
        "Content-Type": "application/json"
    }

    try:
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=12) as response:
            res_body = json.loads(response.read().decode("utf-8"))
            if res_body.get("return") is True:
                store_otp(clean_phone, otp)
                print(f"[SMS DISPATCH] Successfully sent SMS OTP to {clean_phone}")
                return True, "SMS OTP sent successfully."
            else:
                return False, res_body.get("message", ["SMS sending failed"])[0]
    except Exception as e:
        print(f"[SMS ERROR] Failed to send SMS to {clean_phone}: {str(e)}")
        return False, f"Fast2SMS Error: {str(e)}"
