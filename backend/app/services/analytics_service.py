from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.enums import (
    AIAnalysisStatus,
    AssignmentStatus,
    ComplaintStatus,
    Department,
    IncidentStatus,
    Priority,
)
from app.database.models import AIAnalysis, Assignment, Complaint, Incident
from app.schemas.analytics import (
    DepartmentStats,
    DepartmentsOut,
    OverviewOut,
    TrendPoint,
    TrendsOut,
)


def _enum_counts(db: Session, column, enum_cls) -> dict[str, int]:
    rows = db.execute(select(column, func.count()).group_by(column)).all()
    counts = {item.value: 0 for item in enum_cls}
    for value, count in rows:
        key = value.value if hasattr(value, "value") else str(value)
        counts[key] = int(count)
    return counts


def overview(db: Session) -> OverviewOut:
    total_complaints = db.scalar(select(func.count()).select_from(Complaint)) or 0
    complaints_by_status = _enum_counts(db, Complaint.status, ComplaintStatus)
    ai_analysis = _enum_counts(db, Complaint.ai_status, AIAnalysisStatus)

    priority_rows = db.execute(
        select(AIAnalysis.priority, func.count()).group_by(AIAnalysis.priority)
    ).all()
    complaints_by_priority = {
        (p.value if hasattr(p, "value") else str(p)): int(c) for p, c in priority_rows
    }

    dept_rows = db.execute(
        select(AIAnalysis.department, func.count()).group_by(AIAnalysis.department)
    ).all()
    complaints_by_department = {
        (d.value if hasattr(d, "value") else str(d)): int(c) for d, c in dept_rows
    }

    total_incidents = db.scalar(select(func.count()).select_from(Incident)) or 0
    incidents_by_status = _enum_counts(db, Incident.status, IncidentStatus)

    total_assignments = db.scalar(select(func.count()).select_from(Assignment)) or 0
    assignments_by_status = _enum_counts(db, Assignment.status, AssignmentStatus)

    resolved_incidents = (
        db.scalar(
            select(func.count())
            .select_from(Incident)
            .where(
                Incident.status.in_([IncidentStatus.resolved, IncidentStatus.closed])
            )
        )
        or 0
    )
    resolution_rate = (
        round(resolved_incidents / total_incidents, 4) if total_incidents else 0.0
    )

    resolved_rows = db.execute(
        select(Incident.created_at, Incident.resolved_at).where(
            Incident.resolved_at.is_not(None)
        )
    ).all()
    durations = []
    for created_at, resolved_at in resolved_rows:
        if created_at is None or resolved_at is None:
            continue
        durations.append((resolved_at - created_at).total_seconds() / 3600.0)
    average_resolution_hours = (
        round(sum(durations) / len(durations), 2) if durations else None
    )

    return OverviewOut(
        total_complaints=int(total_complaints),
        complaints_by_status=complaints_by_status,
        complaints_by_priority=complaints_by_priority,
        complaints_by_department=complaints_by_department,
        ai_analysis=ai_analysis,
        total_incidents=int(total_incidents),
        incidents_by_status=incidents_by_status,
        total_assignments=int(total_assignments),
        assignments_by_status=assignments_by_status,
        resolved_incidents=int(resolved_incidents),
        resolution_rate=resolution_rate,
        average_resolution_hours=average_resolution_hours,
    )


def departments(db: Session) -> DepartmentsOut:
    complaint_counts: dict[str, int] = {}
    for dept, count in db.execute(
        select(AIAnalysis.department, func.count()).group_by(AIAnalysis.department)
    ).all():
        complaint_counts[dept.value if hasattr(dept, "value") else str(dept)] = int(count)

    incident_rows = db.execute(
        select(Incident.department, Incident.status, func.count()).group_by(
            Incident.department, Incident.status
        )
    ).all()
    incident_totals: dict[str, int] = {}
    open_incidents: dict[str, int] = {}
    resolved_incidents: dict[str, int] = {}
    for dept, status, count in incident_rows:
        key = dept.value if hasattr(dept, "value") else str(dept)
        status_value = status.value if hasattr(status, "value") else str(status)
        incident_totals[key] = incident_totals.get(key, 0) + int(count)
        if status_value in (IncidentStatus.open.value, IncidentStatus.in_progress.value):
            open_incidents[key] = open_incidents.get(key, 0) + int(count)
        if status_value in (IncidentStatus.resolved.value, IncidentStatus.closed.value):
            resolved_incidents[key] = resolved_incidents.get(key, 0) + int(count)

    assignment_counts: dict[str, int] = {}
    for dept, count in db.execute(
        select(Assignment.department, func.count()).group_by(Assignment.department)
    ).all():
        assignment_counts[dept.value if hasattr(dept, "value") else str(dept)] = int(
            count
        )

    keys = set(complaint_counts) | set(incident_totals) | set(assignment_counts)
    items = [
        DepartmentStats(
            department=key,
            complaints=complaint_counts.get(key, 0),
            incidents=incident_totals.get(key, 0),
            open_incidents=open_incidents.get(key, 0),
            resolved_incidents=resolved_incidents.get(key, 0),
            assignments=assignment_counts.get(key, 0),
        )
        for key in sorted(keys)
    ]
    return DepartmentsOut(departments=items)


def trends(db: Session, days: int) -> TrendsOut:
    today = datetime.now(timezone.utc).date()
    start_date = today - timedelta(days=days - 1)
    start_dt = datetime(
        start_date.year, start_date.month, start_date.day, tzinfo=timezone.utc
    )

    buckets = {
        start_date + timedelta(days=i): {
            "complaints": 0,
            "incidents": 0,
            "resolved_incidents": 0,
        }
        for i in range(days)
    }

    def _day_key(value: datetime):
        return value.date() if value.tzinfo else value.replace(tzinfo=timezone.utc).date()

    for (created_at,) in db.execute(
        select(Complaint.created_at).where(Complaint.created_at >= start_dt)
    ).all():
        key = _day_key(created_at)
        if key in buckets:
            buckets[key]["complaints"] += 1

    for (created_at,) in db.execute(
        select(Incident.created_at).where(Incident.created_at >= start_dt)
    ).all():
        key = _day_key(created_at)
        if key in buckets:
            buckets[key]["incidents"] += 1

    for (resolved_at,) in db.execute(
        select(Incident.resolved_at).where(
            Incident.resolved_at.is_not(None), Incident.resolved_at >= start_dt
        )
    ).all():
        key = _day_key(resolved_at)
        if key in buckets:
            buckets[key]["resolved_incidents"] += 1

    series = [
        TrendPoint(
            date=day,
            complaints=values["complaints"],
            incidents=values["incidents"],
            resolved_incidents=values["resolved_incidents"],
        )
        for day, values in sorted(buckets.items())
    ]
    return TrendsOut(
        days=days, from_date=start_date, to_date=today, series=series
    )
