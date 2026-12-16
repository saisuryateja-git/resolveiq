"""Complaint analysis API route."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.analysis import AnalysisResponse
from app.schemas.complaint import ComplaintInput
from app.services.classification import ComplaintAnalyzer
from app.services.llm_service import LLMService

router = APIRouter(tags=["Analysis"])


def get_complaint_analyzer(settings: Settings = Depends(get_settings)) -> ComplaintAnalyzer:
    """Dependency factory for ComplaintAnalyzer."""
    return ComplaintAnalyzer(LLMService(settings))


@router.post("/analyze", response_model=AnalysisResponse)
async def analyze_complaint(
    payload: ComplaintInput,
    analyzer: ComplaintAnalyzer = Depends(get_complaint_analyzer),
) -> AnalysisResponse:
    """Analyze a natural-language complaint and return structured incident intelligence."""
    return await analyzer.analyze(payload)
