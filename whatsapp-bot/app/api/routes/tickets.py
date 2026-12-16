"""Queue, department directory, technician availability, and audit log routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db.models import (
    Complaint,
    DepartmentDirectory,
    EmailLog,
    WhatsAppMessageLog,
    Worker,
    get_db,
    normalize_phone,
)
from app.services.workflow import get_sorted_queue

router = APIRouter(tags=["Operations"])


class WorkerCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=5, max_length=32)
    department_id: str = Field(default="facilities", max_length=64)
    specialty: str = Field(default="plumbing", max_length=64)
    is_available: bool = True


def _serialize_complaint(c: Complaint) -> dict:
    return {
        "id": c.id,
        "ticket_code": c.ticket_code,
        "customer_phone": c.customer_phone,
        "customer_name": c.customer_name,
        "raw_text": c.raw_text,
        "summary": c.summary,
        "category": c.category,
        "department_id": c.department_id,
        "specialty": c.specialty,
        "priority": c.priority,
        "relevancy_score": c.relevancy_score,
        "status": c.status,
        "assigned_worker": c.assigned_worker.name if c.assigned_worker else None,
        "assigned_worker_phone": c.assigned_worker.phone if c.assigned_worker else None,
        "email_sent_to": c.email_sent_to,
        "email_status": c.email_status,
        "created_at": c.created_at.isoformat() if c.created_at else None,
        "assigned_at": c.assigned_at.isoformat() if c.assigned_at else None,
        "resolved_at": c.resolved_at.isoformat() if c.resolved_at else None,
    }


@router.get("/api/queue")
async def list_sorted_queue(db: Session = Depends(get_db)) -> dict:
    complaints = get_sorted_queue(db)
    return {"count": len(complaints), "queue": [_serialize_complaint(c) for c in complaints]}


@router.get("/api/workers")
async def list_workers(db: Session = Depends(get_db)) -> dict:
    workers = db.query(Worker).order_by(Worker.id.asc()).all()
    return {
        "workers": [
            {
                "id": w.id,
                "name": w.name,
                "phone": w.phone,
                "department_id": w.department_id,
                "specialty": w.specialty,
                "is_available": w.is_available,
                "active_ticket_code": w.active_ticket_code,
            }
            for w in workers
        ]
    }


@router.post("/api/workers")
async def upsert_worker(payload: WorkerCreateRequest, db: Session = Depends(get_db)) -> dict:
    clean_phone = normalize_phone(payload.phone)
    if not clean_phone:
        raise HTTPException(status_code=400, detail="Valid phone number required")

    worker = db.query(Worker).filter(Worker.phone == clean_phone).first()
    if worker is None:
        worker = Worker(
            name=payload.name.strip(),
            phone=clean_phone,
            department_id=payload.department_id.strip(),
            specialty=payload.specialty.strip(),
            is_available=payload.is_available,
        )
        db.add(worker)
    else:
        worker.name = payload.name.strip()
        worker.department_id = payload.department_id.strip()
        worker.specialty = payload.specialty.strip()
        worker.is_available = payload.is_available

    db.commit()
    db.refresh(worker)
    return {
        "id": worker.id,
        "name": worker.name,
        "phone": worker.phone,
        "department_id": worker.department_id,
        "specialty": worker.specialty,
        "is_available": worker.is_available,
    }


@router.get("/api/directory")
async def list_department_directory(db: Session = Depends(get_db)) -> dict:
    rows = db.query(DepartmentDirectory).order_by(DepartmentDirectory.id.asc()).all()
    return {
        "directory": [
            {
                "department_id": r.department_id,
                "label": r.label,
                "specialty": r.specialty,
                "directory_email": r.directory_email,
                "directory_folder": r.directory_folder,
            }
            for r in rows
        ]
    }


@router.get("/api/logs")
async def list_audit_logs(db: Session = Depends(get_db)) -> dict:
    emails = db.query(EmailLog).order_by(EmailLog.id.desc()).limit(25).all()
    wa_logs = db.query(WhatsAppMessageLog).order_by(WhatsAppMessageLog.id.desc()).limit(40).all()
    return {
        "emails": [
            {
                "id": e.id,
                "ticket_code": e.ticket_code,
                "department_id": e.department_id,
                "recipient_email": e.recipient_email,
                "subject": e.subject,
                "delivery_status": e.delivery_status,
                "created_at": e.created_at.isoformat() if e.created_at else None,
            }
            for e in emails
        ],
        "whatsapp": [
            {
                "id": w.id,
                "ticket_code": w.ticket_code,
                "direction": w.direction,
                "recipient_or_sender": w.recipient_or_sender,
                "role": w.role,
                "message_text": w.message_text,
                "delivery_status": w.delivery_status,
                "error_detail": w.error_detail,
                "created_at": w.created_at.isoformat() if w.created_at else None,
            }
            for w in wa_logs
        ],
    }
