import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.enums import AIAnalysisStatus, ComplaintStatus, DuplicateMatchStatus
from app.schemas.ai import AIAnalysisOut

TEXT_MIN = 1


class ComplaintCreate(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    description: str = Field(min_length=1, max_length=5000)
    location: str = Field(min_length=1, max_length=200)

    @field_validator("title", "description", "location")
    @classmethod
    def not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value


class ComplaintUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=150)
    description: str | None = Field(default=None, min_length=1, max_length=5000)
    location: str | None = Field(default=None, min_length=1, max_length=200)
    status: ComplaintStatus | None = None

    @field_validator("title", "description", "location")
    @classmethod
    def not_blank(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value

    @model_validator(mode="after")
    def at_least_one_field(self) -> "ComplaintUpdate":
        if not self.model_fields_set:
            raise ValueError("at least one field must be provided")
        return self


class ComplaintOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: str
    location: str
    status: ComplaintStatus
    ai_status: AIAnalysisStatus
    submitted_by_id: uuid.UUID
    incident_id: uuid.UUID | None
    created_at: datetime
    updated_at: datetime
    analysis: AIAnalysisOut | None = None


class ComplaintList(BaseModel):
    items: list[ComplaintOut]
    total: int
    limit: int
    offset: int


class DuplicateOfSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    status: ComplaintStatus
    submitted_by_id: uuid.UUID
    created_at: datetime


class DuplicateMatchOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    complaint_id: uuid.UUID
    duplicate_of_id: uuid.UUID
    similarity: float
    status: DuplicateMatchStatus
    reviewed_by_id: uuid.UUID | None
    reviewed_at: datetime | None
    created_at: datetime
    duplicate_of: DuplicateOfSummary


class DuplicateMatchList(BaseModel):
    matches: list[DuplicateMatchOut]


class DuplicateMatchUpdate(BaseModel):
    status: Literal["confirmed", "dismissed"]
