"""Meta WhatsApp Cloud API webhook + local simulator endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models import get_db
from app.services.workflow import handle_incoming_whatsapp

router = APIRouter(tags=["WhatsApp"])


class SimulateMessageRequest(BaseModel):
    phone: str = Field(..., min_length=5, max_length=32)
    name: str = Field(default="Resident", max_length=120)
    message: str = Field(..., min_length=1, max_length=2000)


@router.get("/api/whatsapp/webhook")
async def verify_meta_webhook(
    hub_mode: str = Query(default="", alias="hub.mode"),
    hub_verify_token: str = Query(default="", alias="hub.verify_token"),
    hub_challenge: str = Query(default="", alias="hub.challenge"),
) -> Response:
    """Verify Meta WhatsApp Cloud API webhook subscription."""
    settings = get_settings()
    if hub_mode == "subscribe" and hub_verify_token == settings.meta_verify_token:
        return Response(content=hub_challenge, media_type="text/plain")
    raise HTTPException(status_code=403, detail="Invalid Meta webhook verification token")


@router.post("/api/whatsapp/webhook")
async def receive_meta_webhook(request: Request, db: Session = Depends(get_db)) -> dict:
    """Process incoming Meta WhatsApp Cloud API webhook events."""
    payload = await request.json()
    processed: list[dict] = []

    for entry in payload.get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value", {})
            contacts = {
                c.get("wa_id"): c.get("profile", {}).get("name", "Resident")
                for c in value.get("contacts", [])
                if c.get("wa_id")
            }
            for msg in value.get("messages", []):
                if msg.get("type") != "text":
                    continue
                sender_phone = str(msg.get("from", ""))
                body_text = str(msg.get("text", {}).get("body", ""))
                if not sender_phone or not body_text.strip():
                    continue
                sender_name = contacts.get(sender_phone, "Resident")
                result = await handle_incoming_whatsapp(
                    db=db,
                    sender_phone=sender_phone,
                    message_text=body_text,
                    sender_name=sender_name,
                )
                processed.append(result)

    return {"status": "ok", "processed_count": len(processed), "results": processed}


@router.post("/api/simulate/customer")
async def simulate_customer_message(
    payload: SimulateMessageRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Simulate a customer WhatsApp complaint locally or trigger live Meta dispatch."""
    return await handle_incoming_whatsapp(
        db=db,
        sender_phone=payload.phone,
        message_text=payload.message,
        sender_name=payload.name,
    )


@router.post("/api/simulate/worker-reply")
async def simulate_worker_reply(
    payload: SimulateMessageRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Simulate a technician/plumber replying 'dn' on WhatsApp."""
    return await handle_incoming_whatsapp(
        db=db,
        sender_phone=payload.phone,
        message_text=payload.message,
        sender_name=payload.name,
    )
