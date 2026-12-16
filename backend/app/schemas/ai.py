import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.enums import Category, Department, Priority


class AIAnalysisPayload(BaseModel):
    """Validated payload returned by the AI engine /analyze endpoint."""

    model_config = ConfigDict(extra="ignore")

    category: Category
    subcategory: str = Field(min_length=1, max_length=64)
    priority: Priority
    department: Department
    summary: str = Field(min_length=1, max_length=1000)
    affected_people: int | None = Field(default=None, ge=0)
    duration: str | None = Field(default=None, max_length=64)
    recommended_actions: list[str] = Field(default_factory=list)
    confidence: float = Field(ge=0.0, le=1.0)
    reasoning: str = ""
    triage_mode: str | None = None
    auto_dispatch_eligible: bool = False

    @field_validator("recommended_actions")
    @classmethod
    def clean_actions(cls, value: list[str]) -> list[str]:
        cleaned = [item.strip() for item in value if isinstance(item, str) and item.strip()]
        return cleaned[:20]


class AIAnalysisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    category: Category
    subcategory: str
    priority: Priority
    department: Department
    summary: str
    affected_people: int | None
    duration: str | None
    recommended_actions: list[str]
    confidence: float
    reasoning: str
    created_at: datetime


class AITextComplaint(BaseModel):
    id: uuid.UUID
    title: str
    description: str
    location: str


class AIDuplicateRequest(BaseModel):
    complaint: AITextComplaint
    existing_complaints: list[AITextComplaint]


class AIRawMatch(BaseModel):
    model_config = ConfigDict(extra="ignore")

    complaint_id: uuid.UUID
    similarity: float = Field(ge=0.0, le=1.0)


class AIDuplicateResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")

    matches: list[AIRawMatch] = Field(default_factory=list)
