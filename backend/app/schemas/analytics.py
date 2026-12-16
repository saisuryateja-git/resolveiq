from datetime import date

from pydantic import BaseModel, Field


class OverviewOut(BaseModel):
    total_complaints: int
    complaints_by_status: dict[str, int]
    complaints_by_priority: dict[str, int]
    complaints_by_department: dict[str, int]
    ai_analysis: dict[str, int]
    total_incidents: int
    incidents_by_status: dict[str, int]
    total_assignments: int
    assignments_by_status: dict[str, int]
    resolved_incidents: int
    resolution_rate: float
    average_resolution_hours: float | None


class DepartmentStats(BaseModel):
    department: str
    complaints: int
    incidents: int
    open_incidents: int
    resolved_incidents: int
    assignments: int


class DepartmentsOut(BaseModel):
    departments: list[DepartmentStats]


class TrendPoint(BaseModel):
    date: date
    complaints: int
    incidents: int
    resolved_incidents: int


class TrendsOut(BaseModel):
    days: int = Field(ge=1, le=365)
    from_date: date
    to_date: date
    series: list[TrendPoint]
