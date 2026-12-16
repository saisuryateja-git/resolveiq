import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    Enum as SAEnum,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from app.core.enums import (
    AIAnalysisStatus,
    AssignmentStatus,
    Category,
    ComplaintStatus,
    Department,
    DuplicateMatchStatus,
    IncidentStatus,
    Priority,
    Role,
)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _enum(enum_cls, length: int = 32, name: str | None = None):
    return SAEnum(
        enum_cls,
        name=name or enum_cls.__name__.lower(),
        native_enum=False,
        length=length,
        values_callable=lambda e: [item.value for item in e],
    )


JSONType = JSON().with_variant(JSONB(), "postgresql")


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[Role] = mapped_column(_enum(Role), nullable=False, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )


class Incident(Base):
    __tablename__ = "incidents"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[Category] = mapped_column(
        _enum(Category), nullable=False, default=Category.other
    )
    priority: Mapped[Priority] = mapped_column(_enum(Priority), nullable=False, index=True)
    department: Mapped[Department] = mapped_column(
        _enum(Department), nullable=False, index=True
    )
    status: Mapped[IncidentStatus] = mapped_column(
        _enum(IncidentStatus), nullable=False, default=IncidentStatus.open, index=True
    )
    created_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    approved_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="RESTRICT"), nullable=True
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    complaints: Mapped[list["Complaint"]] = relationship(
        back_populates="incident", order_by="Complaint.created_at"
    )
    assignments: Mapped[list["Assignment"]] = relationship(
        back_populates="incident", cascade="all, delete-orphan"
    )


class Complaint(Base):
    __tablename__ = "complaints"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    location: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[ComplaintStatus] = mapped_column(
        _enum(ComplaintStatus), nullable=False, default=ComplaintStatus.submitted, index=True
    )
    ai_status: Mapped[AIAnalysisStatus] = mapped_column(
        _enum(AIAnalysisStatus), nullable=False, default=AIAnalysisStatus.pending, index=True
    )
    submitted_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    incident_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("incidents.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    incident: Mapped[Incident | None] = relationship(back_populates="complaints")
    analysis: Mapped["AIAnalysis | None"] = relationship(
        back_populates="complaint",
        uselist=False,
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    status_history: Mapped[list["StatusHistory"]] = relationship(
        back_populates="complaint", cascade="all, delete-orphan", passive_deletes=True
    )


class AIAnalysis(Base):
    __tablename__ = "ai_analyses"
    __table_args__ = (
        CheckConstraint(
            "affected_people IS NULL OR affected_people >= 0",
            name="ck_ai_analyses_affected_people_nonnegative",
        ),
        CheckConstraint(
            "confidence >= 0 AND confidence <= 1", name="ck_ai_analyses_confidence_range"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    complaint_id: Mapped[uuid.UUID] = mapped_column(
        Uuid,
        ForeignKey("complaints.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    category: Mapped[Category] = mapped_column(_enum(Category), nullable=False, index=True)
    subcategory: Mapped[str] = mapped_column(String(64), nullable=False)
    priority: Mapped[Priority] = mapped_column(_enum(Priority), nullable=False, index=True)
    department: Mapped[Department] = mapped_column(
        _enum(Department), nullable=False, index=True
    )
    summary: Mapped[str] = mapped_column(String(1000), nullable=False)
    affected_people: Mapped[int | None] = mapped_column(Integer, nullable=True)
    duration: Mapped[str | None] = mapped_column(String(64), nullable=True)
    recommended_actions: Mapped[list] = mapped_column(JSONType, nullable=False, default=list)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    reasoning: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    complaint: Mapped[Complaint] = relationship(back_populates="analysis")


class Assignment(Base):
    __tablename__ = "assignments"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    incident_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    assignee_name: Mapped[str] = mapped_column(String(120), nullable=False)
    assignee_contact: Mapped[str | None] = mapped_column(String(200), nullable=True)
    assigned_to_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    department: Mapped[Department] = mapped_column(
        _enum(Department), nullable=False, index=True
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[AssignmentStatus] = mapped_column(
        _enum(AssignmentStatus), nullable=False, default=AssignmentStatus.assigned, index=True
    )
    assigned_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    incident: Mapped[Incident] = relationship(back_populates="assignments")


class StatusHistory(Base):
    __tablename__ = "status_history"
    __table_args__ = (
        CheckConstraint(
            "(complaint_id IS NOT NULL) <> (incident_id IS NOT NULL)",
            name="ck_status_history_single_target",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    complaint_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=True, index=True
    )
    incident_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("incidents.id", ondelete="CASCADE"), nullable=True, index=True
    )
    from_status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    to_status: Mapped[str] = mapped_column(String(32), nullable=False)
    changed_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="RESTRICT"), nullable=True
    )
    note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, index=True
    )

    complaint: Mapped[Complaint | None] = relationship(back_populates="status_history")
    incident: Mapped[Incident | None] = relationship()


class DuplicateMatch(Base):
    __tablename__ = "duplicate_matches"
    __table_args__ = (
        UniqueConstraint(
            "complaint_id", "duplicate_of_id", name="uq_duplicate_matches_pair"
        ),
        CheckConstraint(
            "complaint_id <> duplicate_of_id", name="ck_duplicate_matches_not_self"
        ),
        CheckConstraint(
            "similarity >= 0 AND similarity <= 1",
            name="ck_duplicate_matches_similarity_range",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    complaint_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False, index=True
    )
    duplicate_of_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False, index=True
    )
    similarity: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[DuplicateMatchStatus] = mapped_column(
        _enum(DuplicateMatchStatus),
        nullable=False,
        default=DuplicateMatchStatus.pending,
    )
    reviewed_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )

    complaint: Mapped[Complaint] = relationship(foreign_keys=[complaint_id])
    duplicate_of: Mapped[Complaint] = relationship(foreign_keys=[duplicate_of_id])
