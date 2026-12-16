"""End-to-end WhatsApp complaint intake, relevancy queue, worker dispatch, and completion workflow."""

from __future__ import annotations

import re
from sqlalchemy import case
from sqlalchemy.orm import Session

from app.db.models import Complaint, WhatsAppMessageLog, Worker, normalize_phone, utcnow
from app.services.mailer import send_department_email
from app.services.triage import triage_complaint
from app.services.whatsapp import send_whatsapp_text

COMPLETION_PATTERN = re.compile(r"^\s*(dn|done|completed|fixed|resolved)(?:\s+#?(riq-\d+))?\s*[.!]?\s*$", re.IGNORECASE)
GREETING_PATTERN = re.compile(r"^\s*(hi|hello|hey|hii+|namaste|start|status|ok|okay)\s*[.!]?\s*$", re.IGNORECASE)


def _next_ticket_code(db: Session) -> str:
    last = db.query(Complaint).order_by(Complaint.id.desc()).first()
    next_num = (last.id + 1) if last else 1
    return f"RIQ-{next_num:04d}"


def _pick_available_worker(db: Session, department_id: str, specialty: str) -> Worker | None:
    worker = (
        db.query(Worker)
        .filter(
            Worker.department_id == department_id,
            Worker.specialty == specialty,
            Worker.is_available.is_(True),
        )
        .order_by(Worker.id.asc())
        .first()
    )
    if worker is not None:
        return worker
    return (
        db.query(Worker)
        .filter(Worker.department_id == department_id, Worker.is_available.is_(True))
        .order_by(Worker.id.asc())
        .first()
    )


def get_sorted_queue(db: Session) -> list[Complaint]:
    """Return complaints ordered with active items first, sorted by relevancy_score descending."""
    active_first = case((Complaint.status == "resolved", 1), else_=0)
    return (
        db.query(Complaint)
        .order_by(active_first.asc(), Complaint.relevancy_score.desc(), Complaint.created_at.asc())
        .all()
    )


async def handle_incoming_whatsapp(
    db: Session,
    sender_phone: str,
    message_text: str,
    sender_name: str = "Resident",
) -> dict:
    """Process an incoming WhatsApp message from either a technician ('dn') or a customer."""
    clean_phone = normalize_phone(sender_phone)
    text = (message_text or "").strip()

    worker = db.query(Worker).filter(Worker.phone == clean_phone).first()
    if worker is None and len(clean_phone) >= 10:
        suffix = clean_phone[-10:]
        worker = db.query(Worker).filter(Worker.phone.endswith(suffix)).first()
    completion_match = COMPLETION_PATTERN.match(text)

    if worker and completion_match:
        db.add(
            WhatsAppMessageLog(
                ticket_code=worker.active_ticket_code,
                direction="inbound",
                recipient_or_sender=clean_phone,
                role="worker",
                message_text=text,
                delivery_status="received",
            )
        )
        db.commit()

        explicit_code = completion_match.group(2)
        target_code = explicit_code.upper() if explicit_code else worker.active_ticket_code
        complaint = None
        if target_code:
            complaint = db.query(Complaint).filter(Complaint.ticket_code == target_code).first()
        if complaint is None:
            complaint = (
                db.query(Complaint)
                .filter(Complaint.assigned_worker_id == worker.id, Complaint.status != "resolved")
                .order_by(Complaint.assigned_at.desc())
                .first()
            )

        if complaint is None:
            reply = await send_whatsapp_text(
                db,
                clean_phone,
                f"Hi {worker.name}, no active assigned ticket was found for your number.",
                role="worker",
            )
            return {"action": "worker_no_active_ticket", "worker": worker.name, "worker_reply_status": reply.delivery_status}

        resolved_time = utcnow()
        complaint.status = "resolved"
        complaint.resolved_at = resolved_time
        worker.is_available = True
        worker.active_ticket_code = None
        db.commit()
        db.refresh(complaint)

        ts_label = resolved_time.strftime("%Y-%m-%d %H:%M UTC")
        customer_msg = (
            f"ResolveIQ Update: Your ticket {complaint.ticket_code} ({complaint.summary}) "
            f"has been marked RESOLVED by {worker.name} at {ts_label}. Thank you!"
        )
        cust_log = await send_whatsapp_text(
            db,
            complaint.customer_phone,
            customer_msg,
            role="customer",
            ticket_code=complaint.ticket_code,
        )
        worker_log = await send_whatsapp_text(
            db,
            worker.phone,
            f"Confirmed! {complaint.ticket_code} closed at {ts_label}. You are marked Available.",
            role="worker",
            ticket_code=complaint.ticket_code,
        )
        return {
            "action": "resolved_by_worker",
            "ticket_code": complaint.ticket_code,
            "resolved_at": resolved_time.isoformat(),
            "worker": worker.name,
            "customer_confirmation_status": cust_log.delivery_status,
            "customer_confirmation_detail": cust_log.error_detail,
            "worker_ack_status": worker_log.delivery_status,
            "worker_ack_detail": worker_log.error_detail,
        }

    if worker:
        db.add(
            WhatsAppMessageLog(
                ticket_code=worker.active_ticket_code,
                direction="inbound",
                recipient_or_sender=clean_phone,
                role="worker",
                message_text=text,
                delivery_status="received",
            )
        )
        db.commit()
        if worker.active_ticket_code:
            msg = f"Hi {worker.name}, your active ticket is {worker.active_ticket_code}. Reply 'dn' when the work is completed."
        else:
            msg = f"Hi {worker.name}, you are connected to ResolveIQ and marked Available. You will receive new plumbing dispatches here."
        reply = await send_whatsapp_text(
            db,
            worker.phone,
            msg,
            role="worker",
            ticket_code=worker.active_ticket_code,
        )
        return {
            "action": "worker_status_reply",
            "worker": worker.name,
            "active_ticket_code": worker.active_ticket_code,
            "reply_status": reply.delivery_status,
        }

    if GREETING_PATTERN.match(text):
        db.add(
            WhatsAppMessageLog(
                ticket_code=None,
                direction="inbound",
                recipient_or_sender=clean_phone,
                role="customer",
                message_text=text,
                delivery_status="received",
            )
        )
        db.commit()
        reply = await send_whatsapp_text(
            db,
            clean_phone,
            "Welcome to ResolveIQ! Please describe your issue and location (e.g., 'Water leakage in Hostel Block B bathroom') so we can route it to the right team.",
            role="customer",
        )
        return {
            "action": "customer_greeting_reply",
            "reply_status": reply.delivery_status,
        }

    # Customer complaint intake
    ticket_code = _next_ticket_code(db)
    db.add(
        WhatsAppMessageLog(
            ticket_code=ticket_code,
            direction="inbound",
            recipient_or_sender=clean_phone,
            role="customer",
            message_text=text,
            delivery_status="received",
        )
    )
    db.commit()

    triage = await triage_complaint(text)
    complaint = Complaint(
        ticket_code=ticket_code,
        customer_phone=clean_phone,
        customer_name=sender_name or "Resident",
        raw_text=text,
        summary=triage.summary,
        category=triage.category,
        department_id=triage.department_id,
        specialty=triage.specialty,
        priority=triage.priority,
        relevancy_score=triage.relevancy_score,
        status="queued",
    )
    db.add(complaint)
    db.commit()
    db.refresh(complaint)

    email_log = send_department_email(
        db=db,
        ticket_code=ticket_code,
        department_id=triage.department_id,
        priority=triage.priority,
        summary=triage.summary,
        raw_text=text,
        customer_phone=clean_phone,
    )
    complaint.email_sent_to = email_log.recipient_email
    complaint.email_status = email_log.delivery_status

    assigned_worker = _pick_available_worker(db, triage.department_id, triage.specialty)
    worker_msg_status = None
    worker_msg_detail = None
    if assigned_worker is not None:
        assigned_worker.is_available = False
        assigned_worker.active_ticket_code = ticket_code
        complaint.assigned_worker_id = assigned_worker.id
        complaint.assigned_at = utcnow()
        complaint.status = "dispatched"
        db.commit()
        db.refresh(complaint)

        dispatch_text = (
            f"ResolveIQ Dispatch [{ticket_code}] ({triage.priority.upper()} · {triage.specialty}):\n"
            f"{triage.summary}\n"
            f"Reporter: {clean_phone}\n"
            f"Reply 'dn' when the work is completed."
        )
        w_log = await send_whatsapp_text(
            db,
            assigned_worker.phone,
            dispatch_text,
            role="worker",
            ticket_code=ticket_code,
        )
        worker_msg_status = w_log.delivery_status
        worker_msg_detail = w_log.error_detail
    else:
        db.commit()
        db.refresh(complaint)

    if assigned_worker is not None:
        ack_text = (
            f"ResolveIQ logged {ticket_code} ({triage.priority.upper()} · {triage.department_id}). "
            f"Email sent to {email_log.recipient_email}. Assigned to {assigned_worker.name}; "
            f"we will confirm once resolved."
        )
    else:
        ack_text = (
            f"ResolveIQ logged {ticket_code} ({triage.priority.upper()} · {triage.department_id}). "
            f"Email sent to {email_log.recipient_email}. Queued for the next available technician."
        )
    cust_ack = await send_whatsapp_text(
        db,
        clean_phone,
        ack_text,
        role="customer",
        ticket_code=ticket_code,
    )

    return {
        "action": "complaint_logged",
        "ticket_code": ticket_code,
        "department_id": complaint.department_id,
        "specialty": complaint.specialty,
        "priority": complaint.priority,
        "relevancy_score": complaint.relevancy_score,
        "triage_source": triage.source,
        "email_sent_to": email_log.recipient_email,
        "email_status": email_log.delivery_status,
        "assigned_worker": assigned_worker.name if assigned_worker else None,
        "worker_dispatch_status": worker_msg_status,
        "worker_dispatch_detail": worker_msg_detail,
        "customer_ack_status": cust_ack.delivery_status,
        "customer_ack_detail": cust_ack.error_detail,
        "status": complaint.status,
    }
