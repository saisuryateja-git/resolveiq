import uuid

from fastapi import APIRouter, Query, status

from app.api.deps import AdminUser, CurrentUser, DbSession
from app.core.enums import Department, IncidentStatus, Priority
from app.schemas.incident import (
    IncidentCreate,
    IncidentList,
    IncidentOut,
    IncidentStatusUpdate,
)
from app.services import incident_service

router = APIRouter(prefix="/api/incidents", tags=["incidents"])


@router.get("", response_model=IncidentList)
def list_incidents(
    user: CurrentUser,
    db: DbSession,
    status_filter: IncidentStatus | None = Query(default=None, alias="status"),
    department: Department | None = None,
    priority: Priority | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> IncidentList:
    items, total = incident_service.list_incidents(
        db,
        user,
        status=status_filter,
        department=department,
        priority=priority,
        limit=limit,
        offset=offset,
    )
    return IncidentList(items=items, total=total, limit=limit, offset=offset)


@router.get("/{incident_id}", response_model=IncidentOut)
def get_incident(
    incident_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> IncidentOut:
    return incident_service.get_incident(db, incident_id, user)


@router.post("", response_model=IncidentOut, status_code=status.HTTP_201_CREATED)
def create_incident(
    payload: IncidentCreate, admin: AdminUser, db: DbSession
) -> IncidentOut:
    return incident_service.create_incident(db, admin, payload)


@router.patch("/{incident_id}/status", response_model=IncidentOut)
def update_incident_status(
    incident_id: uuid.UUID,
    payload: IncidentStatusUpdate,
    admin: AdminUser,
    db: DbSession,
) -> IncidentOut:
    return incident_service.update_incident_status(db, incident_id, admin, payload)
