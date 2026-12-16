import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.enums import AssignmentStatus, Department


class AssignmentCreate(BaseModel):
    incident_id: uuid.UUID
    assignee_name: str = Field(min_length=1, max_length=120)
    assignee_contact: str | None = Field(default=None, max_length=200)
    assigned_to_user_id: uuid.UUID | None = None
    department: Department | None = None
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("assignee_name")
    @classmethod
    def not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value


class AssignmentUpdate(BaseModel):
    status: AssignmentStatus | None = None
    assignee_name: str | None = Field(default=None, min_length=1, max_length=120)
    assignee_contact: str | None = Field(default=None, max_length=200)
    assigned_to_user_id: uuid.UUID | None = None
    department: Department | None = None
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("assignee_name")
    @classmethod
    def not_blank(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value

    @model_validator(mode="after")
    def at_least_one_field(self) -> "AssignmentUpdate":
        if not self.model_fields_set:
            raise ValueError("at least one field must be provided")
        return self


class AssignmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    incident_id: uuid.UUID
    assignee_name: str
    assignee_contact: str | None
    assigned_to_user_id: uuid.UUID | None
    department: Department
    notes: str | None
    status: AssignmentStatus
    assigned_by_id: uuid.UUID
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class AssignmentList(BaseModel):
    items: list[AssignmentOut]
    total: int
    limit: int
    offset: int
