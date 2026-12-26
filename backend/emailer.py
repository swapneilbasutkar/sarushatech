"""Transactional email through Resend (https://resend.com).

Needs RESEND_API_KEY and EMAIL_FROM, e.g. "Sarusha Technologies <quotes@sarushatech.com>".
The domain in EMAIL_FROM must be verified in the Resend dashboard."""

import logging
import os

import httpx
from fastapi import HTTPException

try:
    from backend.email_guard import _assert_safe_email
except ModuleNotFoundError:
    from email_guard import _assert_safe_email

logger = logging.getLogger(__name__)
RESEND_URL = "https://api.resend.com/emails"
DEFAULT_FROM = "Sarusha Technologies <onboarding@resend.dev>"  # Resend's test sender: delivers only to your own address


async def send_email(*, to: list[str], subject: str, html: str, idempotency_key: str | None = None,
                     reply_to: str | None = None) -> str:
    _assert_safe_email(subject, html)
    key = os.environ.get("RESEND_API_KEY")
    if not key:
        raise HTTPException(503, "Email is not configured yet")
    payload = {"from": os.environ.get("EMAIL_FROM") or DEFAULT_FROM, "to": to, "subject": subject, "html": html}
    if reply_to:
        payload["reply_to"] = reply_to
    headers = {"Authorization": f"Bearer {key}"}
    if idempotency_key:
        headers["Idempotency-Key"] = idempotency_key
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(RESEND_URL, headers=headers, json=payload)
    if resp.status_code == 200:
        return resp.json().get("id", "")
    if resp.status_code == 422:
        logger.warning("Email rejected: %s", resp.text[:300])
        raise HTTPException(422, "This email could not be sent")
    if resp.status_code == 429:
        raise HTTPException(429, "Too many emails, try again in a few minutes")
    logger.error("Email send failed: %s %s", resp.status_code, resp.text[:300])
    raise HTTPException(502, "Failed to send email")
