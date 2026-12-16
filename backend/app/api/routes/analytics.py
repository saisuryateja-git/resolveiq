from fastapi import APIRouter, Query

from app.api.deps import AdminUser, DbSession
from app.schemas.analytics import DepartmentsOut, OverviewOut, TrendsOut
from app.services import analytics_service

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/overview", response_model=OverviewOut)
def overview(admin: AdminUser, db: DbSession) -> OverviewOut:
    return analytics_service.overview(db)


@router.get("/departments", response_model=DepartmentsOut)
def departments(admin: AdminUser, db: DbSession) -> DepartmentsOut:
    return analytics_service.departments(db)


@router.get("/trends", response_model=TrendsOut)
def trends(
    admin: AdminUser,
    db: DbSession,
    days: int = Query(default=30, ge=1, le=365),
) -> TrendsOut:
    return analytics_service.trends(db, days)
