"""Meta WhatsApp Cloud API client + message audit logger."""

from __future__ import annotations

import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models import WhatsAppMessageLog, normalize_phone


async def send_whatsapp_text(
    db: Session,
    to_phone: str,
    text: str,
    role: str,
    ticket_code: str | None = None,
) -> WhatsAppMessageLog:
    """Send a WhatsApp text message via Meta Graph API (or record simulated_local if key is unset)."""
    clean_phone = normalize_phone(to_phone)
    settings = get_settings()
    delivery_status = "simulated_local"
    error_detail: str | None = None

    if settings.meta_configured and clean_phone:
        url = f"https://graph.facebook.com/{settings.meta_graph_version}/{settings.meta_phone_number_id}/messages"
        headers = {
            "Authorization": f"Bearer {settings.meta_access_token}",
            "Content-Type": "application/json",
        }
        payload = {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": clean_phone,
            "type": "text",
            "text": {"preview_url": False, "body": text},
        }
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(url, headers=headers, json=payload)
                if resp.is_success:
                    delivery_status = "sent_meta"
                    try:
                        msgs = resp.json().get("messages") or []
                        if msgs and isinstance(msgs[0], dict) and msgs[0].get("id"):
                            error_detail = f"wamid={msgs[0]['id']}"
                    except Exception:
                        pass
                else:
                    delivery_status = "failed"
                    error_detail = f"HTTP {resp.status_code}: {resp.text[:280]}"
        except Exception as exc:
            delivery_status = "failed"
            error_detail = str(exc)[:280]

    log = WhatsAppMessageLog(
        ticket_code=ticket_code,
        direction="outbound",
        recipient_or_sender=clean_phone,
        role=role,
        message_text=text,
        delivery_status=delivery_status,
        error_detail=error_detail,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log
