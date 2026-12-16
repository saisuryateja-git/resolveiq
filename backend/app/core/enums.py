from enum import Enum


class Role(str, Enum):
    student = "student"
    admin = "admin"


class Priority(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class Category(str, Enum):
    maintenance = "maintenance"
    safety = "safety"
    cleanliness = "cleanliness"
    academics = "academics"
    administration = "administration"
    hostel = "hostel"
    infrastructure = "infrastructure"
    welfare = "welfare"
    other = "other"


class Department(str, Enum):
    facilities = "facilities"
    hostel_administration = "hostel_administration"
    academic_office = "academic_office"
    security = "security"
    administration = "administration"
    sanitation = "sanitation"
    it_support = "it_support"
    other = "other"


class ComplaintStatus(str, Enum):
    submitted = "submitted"
    under_review = "under_review"
    in_incident = "in_incident"
    resolved = "resolved"
    rejected = "rejected"
    closed = "closed"


class AIAnalysisStatus(str, Enum):
    pending = "pending"
    completed = "completed"
    failed = "failed"


class IncidentStatus(str, Enum):
    open = "open"
    in_progress = "in_progress"
    resolved = "resolved"
    closed = "closed"


class AssignmentStatus(str, Enum):
    assigned = "assigned"
    in_progress = "in_progress"
    completed = "completed"
    cancelled = "cancelled"


class DuplicateMatchStatus(str, Enum):
    pending = "pending"
    confirmed = "confirmed"
    dismissed = "dismissed"


# Allowed status transitions. Empty means terminal state.
COMPLAINT_TRANSITIONS: dict[ComplaintStatus, set[ComplaintStatus]] = {
    ComplaintStatus.submitted: {ComplaintStatus.under_review, ComplaintStatus.rejected},
    ComplaintStatus.under_review: {ComplaintStatus.rejected},
    ComplaintStatus.in_incident: set(),
    ComplaintStatus.resolved: set(),
    ComplaintStatus.rejected: set(),
    ComplaintStatus.closed: set(),
}

INCIDENT_TRANSITIONS: dict[IncidentStatus, set[IncidentStatus]] = {
    IncidentStatus.open: {
        IncidentStatus.in_progress,
        IncidentStatus.resolved,
        IncidentStatus.closed,
    },
    IncidentStatus.in_progress: {
        IncidentStatus.resolved,
        IncidentStatus.open,
        IncidentStatus.closed,
    },
    IncidentStatus.resolved: {IncidentStatus.closed, IncidentStatus.in_progress},
    IncidentStatus.closed: set(),
}

ASSIGNMENT_TRANSITIONS: dict[AssignmentStatus, set[AssignmentStatus]] = {
    AssignmentStatus.assigned: {
        AssignmentStatus.in_progress,
        AssignmentStatus.completed,
        AssignmentStatus.cancelled,
    },
    AssignmentStatus.in_progress: {
        AssignmentStatus.completed,
        AssignmentStatus.cancelled,
    },
    AssignmentStatus.completed: set(),
    AssignmentStatus.cancelled: set(),
}

# Complaint status implied by an incident status.
INCIDENT_TO_COMPLAINT_STATUS: dict[IncidentStatus, ComplaintStatus] = {
    IncidentStatus.open: ComplaintStatus.in_incident,
    IncidentStatus.in_progress: ComplaintStatus.in_incident,
    IncidentStatus.resolved: ComplaintStatus.resolved,
    IncidentStatus.closed: ComplaintStatus.closed,
}
