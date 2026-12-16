"""Department directory email dispatcher & local outbox logger."""

from __future__ import annotations

import smtplib
from email.message import EmailMessage

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models import DepartmentDirectory, EmailLog


def send_department_email(
    db: Session,
    ticket_code: str,
    department_id: str,
    priority: str,
    summary: str,
    raw_text: str,
    customer_phone: str,
) -> EmailLog:
    """Send complaint log email to the matched department directory address (SMTP or DB outbox log)."""
    directory = (
        db.query(DepartmentDirectory)
        .filter(DepartmentDirectory.department_id == department_id)
        .first()
    )
    if directory is None:
        directory = (
            db.query(DepartmentDirectory)
            .filter(DepartmentDirectory.department_id == "other")
            .first()
        )
    recipient = directory.directory_email if directory else "triage@woxsen.edu.in"
    folder = directory.directory_folder if directory else "general_triage"

    subject = f"[{priority.upper()}] {ticket_code} · New {department_id.replace('_', ' ').title()} Complaint"
    body = (
        f"Ticket: {ticket_code}\n"
        f"Directory: {folder}\n"
        f"Priority: {priority.upper()}\n"
        f"Reporter WhatsApp: {customer_phone}\n"
        f"Summary: {summary}\n\n"
        f"Original Message:\n{raw_text}\n"
    )

    settings = get_settings()
    delivery_status = "logged_local"
    if settings.smtp_configured:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = settings.smtp_from
            msg["To"] = recipient
            msg.set_content(body)
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
                server.starttls()
                server.login(settings.smtp_user, settings.smtp_password)
                server.send_message(msg)
            delivery_status = "sent_smtp"
        except Exception:
            delivery_status = "logged_local"

    log = EmailLog(
        ticket_code=ticket_code,
        department_id=department_id,
        recipient_email=recipient,
        subject=subject,
        body=body,
        delivery_status=delivery_status,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log
