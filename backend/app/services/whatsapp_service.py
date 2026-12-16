"""Failure-safe Meta WhatsApp Cloud API notification helper."""

import logging

import httpx

from app.core.config import get_settings

logger = logging.getLogger("resolveiq.whatsapp")


def _make_client() -> httpx.Client:
    return httpx.Client(timeout=10.0)


def normalize_phone(phone: str | None) -> str:
    """Return digits-only phone number if input looks like a phone number, else ''."""
    if not phone or "@" in phone:
        return ""
    digits = "".join(ch for ch in phone if ch.isdigit())
    return digits if len(digits) >= 7 else ""


def resolve_target_phone(recipient_contact: str | None = None) -> str:
    """Resolve recipient phone from explicit contact or fallback dispatch phone."""
    direct = normalize_phone(recipient_contact)
    if direct:
        return direct
    settings = get_settings()
    return normalize_phone(settings.meta_dispatch_to_phone)


def send_whatsapp_text(to_phone: str | None, message: str) -> bool:
    """Send a WhatsApp text notification via Meta Graph API.

    Never raises and never logs tokens or sensitive credentials.
    """
    try:
        settings = get_settings()
        target_phone = resolve_target_phone(to_phone)
        if not settings.meta_configured or not target_phone or not message.strip():
            return False

        version = (settings.meta_graph_version or "v21.0").strip().strip("/")
        phone_number_id = settings.meta_phone_number_id.strip()
        url = f"https://graph.facebook.com/{version}/{phone_number_id}/messages"
        headers = {
            "Authorization": f"Bearer {settings.meta_access_token.strip()}",
            "Content-Type": "application/json",
        }
        payload = {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": target_phone,
            "type": "text",
            "text": {"preview_url": False, "body": message.strip()},
        }

        with _make_client() as client:
            response = client.post(url, headers=headers, json=payload)

        if response.is_success:
            logger.info(
                "WhatsApp notification delivered status=%s phone_tail=%s",
                response.status_code,
                target_phone[-4:],
            )
            return True

        logger.warning(
            "WhatsApp notification failed status=%s phone_tail=%s",
            response.status_code,
            target_phone[-4:],
        )
        return False
    except Exception as exc:
        logger.warning(
            "WhatsApp notification error error_type=%s",
            type(exc).__name__,
        )
        return False


def notify_assignment_created(
    *,
    incident_title: str,
    priority: str,
    department: str,
    assignee_name: str,
    assignee_contact: str | None = None,
    notes: str | None = None,
    location: str | None = None,
) -> bool:
    """Build and send a best-effort assignment dispatch message over WhatsApp."""
    try:
        lines = [
            "[ResolveIQ Dispatch]",
            f"Incident: {incident_title} ({priority.upper()})",
            f"Department: {department}",
            f"Assignee: {assignee_name}",
        ]
        if location:
            lines.append(f"Location: {location}")
        if notes:
            lines.append(f"Notes: {notes}")
        return send_whatsapp_text(assignee_contact, "\n".join(lines))
    except Exception as exc:
        logger.warning(
            "WhatsApp dispatch formatting error error_type=%s",
            type(exc).__name__,
        )
        return False
