"""SQLAlchemy ORM models and database session management for ResolveIQ."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Generator

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, sessionmaker

from app.core.config import get_settings


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def normalize_phone(phone: str) -> str:
    """Normalize phone number to digits only for reliable WhatsApp sender matching."""
    return "".join(ch for ch in (phone or "") if ch.isdigit())


class Base(DeclarativeBase):
    pass


class DepartmentDirectory(Base):
    __tablename__ = "department_directory"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    department_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    label: Mapped[str] = mapped_column(String(128))
    specialty: Mapped[str] = mapped_column(String(64), default="general")
    directory_email: Mapped[str] = mapped_column(String(255))
    directory_folder: Mapped[str] = mapped_column(String(128))


class Worker(Base):
    __tablename__ = "workers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    department_id: Mapped[str] = mapped_column(String(64), index=True)
    specialty: Mapped[str] = mapped_column(String(64), default="general")
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)
    active_ticket_code: Mapped[str | None] = mapped_column(String(32), nullable=True)

    complaints: Mapped[list["Complaint"]] = relationship(back_populates="assigned_worker")


class Complaint(Base):
    __tablename__ = "complaints"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ticket_code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    customer_phone: Mapped[str] = mapped_column(String(32), index=True)
    customer_name: Mapped[str] = mapped_column(String(120), default="Resident")
    raw_text: Mapped[str] = mapped_column(Text)
    summary: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(64))
    department_id: Mapped[str] = mapped_column(String(64), index=True)
    specialty: Mapped[str] = mapped_column(String(64), default="general")
    priority: Mapped[str] = mapped_column(String(32), default="medium")
    relevancy_score: Mapped[float] = mapped_column(Float, default=0.5)
    status: Mapped[str] = mapped_column(String(32), default="queued", index=True)  # queued | dispatched | resolved
    assigned_worker_id: Mapped[int | None] = mapped_column(ForeignKey("workers.id"), nullable=True)
    email_sent_to: Mapped[str | None] = mapped_column(String(255), nullable=True)
    email_status: Mapped[str] = mapped_column(String(32), default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    assigned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    assigned_worker: Mapped[Worker | None] = relationship(back_populates="complaints")


class EmailLog(Base):
    __tablename__ = "email_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ticket_code: Mapped[str] = mapped_column(String(32), index=True)
    department_id: Mapped[str] = mapped_column(String(64))
    recipient_email: Mapped[str] = mapped_column(String(255))
    subject: Mapped[str] = mapped_column(String(255))
    body: Mapped[str] = mapped_column(Text)
    delivery_status: Mapped[str] = mapped_column(String(32))  # sent_smtp | logged_local
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class WhatsAppMessageLog(Base):
    __tablename__ = "whatsapp_message_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ticket_code: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    direction: Mapped[str] = mapped_column(String(16))  # inbound | outbound
    recipient_or_sender: Mapped[str] = mapped_column(String(32))
    role: Mapped[str] = mapped_column(String(32))  # customer | worker
    message_text: Mapped[str] = mapped_column(Text)
    delivery_status: Mapped[str] = mapped_column(String(32))  # received | sent_meta | simulated_local | failed
    error_detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


_engines: dict[str, object] = {}
_session_makers: dict[str, sessionmaker[Session]] = {}


def get_session_maker(database_url: str | None = None) -> sessionmaker[Session]:
    url = database_url or get_settings().database_url
    if url not in _session_makers:
        connect_args = {"check_same_thread": False} if url.startswith("sqlite") else {}
        engine = create_engine(url, connect_args=connect_args, future=True)
        _engines[url] = engine
        _session_makers[url] = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
        Base.metadata.create_all(bind=engine)
    return _session_makers[url]


def seed_defaults(db: Session) -> None:
    """Seed department directory emails and initial technicians if tables are empty."""
    if db.query(DepartmentDirectory).count() == 0:
        defaults = [
            DepartmentDirectory(
                department_id="facilities",
                label="Facilities & Plumbing",
                specialty="plumbing",
                directory_email="plumbing-facilities@woxsen.edu.in",
                directory_folder="facilities/plumbing",
            ),
            DepartmentDirectory(
                department_id="it_support",
                label="IT Support",
                specialty="network",
                directory_email="it-support@woxsen.edu.in",
                directory_folder="it_support",
            ),
            DepartmentDirectory(
                department_id="hostel_administration",
                label="Hostel Administration",
                specialty="hostel",
                directory_email="hostel-admin@woxsen.edu.in",
                directory_folder="hostel_admin",
            ),
            DepartmentDirectory(
                department_id="security",
                label="Campus Security",
                specialty="security",
                directory_email="security@woxsen.edu.in",
                directory_folder="security",
            ),
            DepartmentDirectory(
                department_id="academics",
                label="Academics",
                specialty="academics",
                directory_email="academics@woxsen.edu.in",
                directory_folder="academics",
            ),
            DepartmentDirectory(
                department_id="academic_office",
                label="Academic Office",
                specialty="academics",
                directory_email="academics@woxsen.edu.in",
                directory_folder="academic_office",
            ),
            DepartmentDirectory(
                department_id="administration",
                label="Administration",
                specialty="general",
                directory_email="admin@woxsen.edu.in",
                directory_folder="administration",
            ),
            DepartmentDirectory(
                department_id="sanitation",
                label="Sanitation",
                specialty="sanitation",
                directory_email="sanitation@woxsen.edu.in",
                directory_folder="sanitation",
            ),
            DepartmentDirectory(
                department_id="transport",
                label="Transport",
                specialty="transport",
                directory_email="transport@woxsen.edu.in",
                directory_folder="transport",
            ),
            DepartmentDirectory(
                department_id="finance",
                label="Finance",
                specialty="finance",
                directory_email="finance@woxsen.edu.in",
                directory_folder="finance",
            ),
            DepartmentDirectory(
                department_id="other",
                label="General Triage",
                specialty="general",
                directory_email="triage@woxsen.edu.in",
                directory_folder="general_triage",
            ),
        ]
        db.add_all(defaults)
        db.commit()

    if db.query(Worker).count() == 0:
        workers = [
            Worker(
                name="Teammate (Plumber)",
                phone="919550086641",
                department_id="facilities",
                specialty="plumbing",
                is_available=True,
            ),
            Worker(
                name="Suresh (Plumber)",
                phone="919000000102",
                department_id="facilities",
                specialty="plumbing",
                is_available=True,
            ),
            Worker(
                name="Kiran (Network Tech)",
                phone="919000000103",
                department_id="it_support",
                specialty="network",
                is_available=True,
            ),
            Worker(
                name="Mahesh (Hostel Maintenance)",
                phone="919000000104",
                department_id="hostel_administration",
                specialty="hostel",
                is_available=True,
            ),
        ]
        db.add_all(workers)
        db.commit()


def init_db(database_url: str | None = None) -> None:
    maker = get_session_maker(database_url)
    with maker() as db:
        seed_defaults(db)


def get_db() -> Generator[Session, None, None]:
    maker = get_session_maker()
    db = maker()
    try:
        yield db
    finally:
        db.close()
