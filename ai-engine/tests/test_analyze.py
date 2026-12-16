"""Tests for GET /health and POST /analyze endpoints."""

from __future__ import annotations

import json
from dataclasses import replace

import httpx
from fastapi.testclient import TestClient

from app.api.routes.analyze import get_complaint_analyzer
from app.core.config import Settings, load_settings
from app.main import create_app
from app.services.classification import ComplaintAnalyzer
from app.services.llm_service import LLMService


def _make_settings(**overrides) -> Settings:
    base = Settings(
        app_name="ResolveIQ AI Engine",
        app_version="1.0.0",
        host="0.0.0.0",
        port=8001,
        llm_provider="gemini",
        llm_model="gemini-3.5-flash-lite",
        llm_api_key="test-key",
        llm_base_url="",
        llm_timeout_seconds=9.0,
        llm_max_retries=1,
        embedding_provider="gemini",
        embedding_model="gemini-embedding-001",
        embedding_api_key="test-key",
        embedding_base_url="",
        duplicate_similarity_threshold=0.80,
        log_level="INFO",
    )
    return replace(base, **overrides)


def _gemini_payload(structured_json: dict | str) -> dict:
    text = structured_json if isinstance(structured_json, str) else json.dumps(structured_json)
    return {"candidates": [{"content": {"parts": [{"text": text}]}}]}


def test_default_timeout_fits_within_backend_read_budget(monkeypatch) -> None:
    monkeypatch.delenv("LLM_TIMEOUT_SECONDS", raising=False)
    monkeypatch.delenv("LLM_MAX_RETRIES", raising=False)
    settings = load_settings()
    assert settings.llm_timeout_seconds == 9.0
    assert settings.llm_max_retries == 1
    assert settings.llm_timeout_seconds * (settings.llm_max_retries + 1) < 20.0


def test_health_endpoint_does_not_leak_secrets(monkeypatch) -> None:
    monkeypatch.setenv("LLM_API_KEY", "super-secret-value")
    app = create_app()
    client = TestClient(app)
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["service"] == "resolveiq-ai-engine"
    assert "super-secret-value" not in json.dumps(data)


def test_analyze_critical_water_supply_complaint() -> None:
    expected = {
        "category": "Maintenance",
        "subcategory": "Water Supply",
        "priority": "CRITICAL",
        "department": "Facilities",
        "summary": "Water unavailable in Hostel Block B for two days.",
        "affected_people": 20,
        "duration": "2 days",
        "recommended_actions": [
            "Inspect the water supply system",
            "Notify hostel administration",
            "Provide temporary water arrangements",
        ],
        "confidence": 0.92,
        "reasoning": "Extended water unavailability affects 20 students and poses hygiene risks.",
    }

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=_gemini_payload(expected))

    app = create_app()
    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_complaint_analyzer] = lambda: ComplaintAnalyzer(
        LLMService(_make_settings(), http_client=mock_client)
    )

    client = TestClient(app)
    resp = client.post(
        "/analyze",
        json={
            "title": "Water supply problem",
            "description": "Water supply has stopped in Hostel Block B. Around 20 students are affected and it has been two days.",
            "location": "Hostel Block B",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["category"] == "maintenance"
    assert body["subcategory"] == "water_supply"
    assert body["priority"] == "critical"
    assert body["department"] == "facilities"
    assert body["affected_people"] == 20
    assert body["duration"] == "2 days"
    assert len(body["recommended_actions"]) == 3
    assert body["confidence"] == 0.92
    assert body["auto_dispatch_eligible"] is True
    assert body["triage_mode"] == "auto_assign_with_override"


def test_analyze_maps_alias_category_department_and_caps_64_char_fields() -> None:
    llm_output = {
        "category": "it_infrastructure",
        "subcategory": "campus_wireless_network_authentication_portal_intermittent_disconnects_block_c",
        "priority": "high",
        "department": "finance",
        "summary": "Portal and billing fee payment timeout.",
        "affected_people": 12,
        "duration": "ongoing for approximately three consecutive weekdays since Monday morning",
        "recommended_actions": ["Verify gateway logs"],
        "confidence": 0.81,
        "reasoning": "Affects multiple students attempting fee submission.",
    }

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=_gemini_payload(llm_output))

    app = create_app()
    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_complaint_analyzer] = lambda: ComplaintAnalyzer(
        LLMService(_make_settings(), http_client=mock_client)
    )

    client = TestClient(app)
    resp = client.post(
        "/analyze",
        json={"title": "Portal issue", "description": "Fee portal timing out."},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["category"] == "infrastructure"
    assert body["department"] == "administration"
    assert len(body["subcategory"]) <= 64
    assert len(body["duration"]) <= 64


def test_analyze_low_priority_and_ambiguous_department_fallback() -> None:
    llm_output = {
        "category": "unrecognized_category",
        "subcategory": "unclear_request",
        "priority": "low",
        "department": "unknown_mystery_dept",
        "summary": "Minor unclear issue reported without specific location or urgency.",
        "affected_people": None,
        "duration": None,
        "recommended_actions": ["Request clarification from the complainant"],
        "confidence": 0.41,
        "reasoning": "Only a single minor note was submitted with no safety or operational disruption.",
    }

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=_gemini_payload(llm_output))

    app = create_app()
    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_complaint_analyzer] = lambda: ComplaintAnalyzer(
        LLMService(_make_settings(), http_client=mock_client)
    )

    client = TestClient(app)
    resp = client.post(
        "/analyze",
        json={"title": "Something feels off", "description": "Please look into this when free."},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["category"] == "other"
    assert body["priority"] == "low"
    assert body["department"] == "other"
    assert body["auto_dispatch_eligible"] is False
    assert body["triage_mode"] == "human_review_required"
    assert "uncertain" in body["reasoning"].lower()


def test_analyze_missing_api_key_returns_503() -> None:
    app = create_app()
    app.dependency_overrides[get_complaint_analyzer] = lambda: ComplaintAnalyzer(
        LLMService(_make_settings(llm_api_key=""))
    )

    client = TestClient(app)
    resp = client.post(
        "/analyze",
        json={"title": "Wi-Fi down", "description": "No Wi-Fi in library second floor."},
    )
    assert resp.status_code == 503
    assert resp.json()["error"] == "ai_service_not_configured"


def test_analyze_llm_timeout_returns_504() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    app = create_app()
    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_complaint_analyzer] = lambda: ComplaintAnalyzer(
        LLMService(_make_settings(llm_max_retries=0), http_client=mock_client)
    )

    client = TestClient(app)
    resp = client.post(
        "/analyze",
        json={"title": "Wi-Fi down", "description": "No Wi-Fi in library second floor."},
    )
    assert resp.status_code == 504
    assert resp.json()["error"] == "llm_timeout"


def test_analyze_malformed_llm_json_returns_502() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=_gemini_payload("Sorry, I cannot output JSON right now."))

    app = create_app()
    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_complaint_analyzer] = lambda: ComplaintAnalyzer(
        LLMService(_make_settings(), http_client=mock_client)
    )

    client = TestClient(app)
    resp = client.post(
        "/analyze",
        json={"title": "Power outage", "description": "No power in Lab 3."},
    )
    assert resp.status_code == 502
    assert resp.json()["error"] == "llm_output_invalid"


def test_analyze_schema_invalid_llm_output_returns_502() -> None:
    bad_schema = {
        "category": "maintenance",
        "subcategory": "power",
        "priority": "super_urgent",
        "department": "facilities",
        "summary": "Power outage.",
        "recommended_actions": ["Inspect breaker"],
        "confidence": 1.5,
        "reasoning": "Outage.",
    }

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=_gemini_payload(bad_schema))

    app = create_app()
    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_complaint_analyzer] = lambda: ComplaintAnalyzer(
        LLMService(_make_settings(), http_client=mock_client)
    )

    client = TestClient(app)
    resp = client.post(
        "/analyze",
        json={"title": "Power outage", "description": "No power in Lab 3."},
    )
    assert resp.status_code == 502
    assert resp.json()["error"] == "llm_output_invalid"


def test_analyze_retries_transient_503_and_succeeds() -> None:
    calls = {"count": 0}
    valid = {
        "category": "infrastructure",
        "subcategory": "wifi_outage",
        "priority": "high",
        "department": "it_support",
        "summary": "Campus Wi-Fi unreachable across Lecture Hall 2.",
        "affected_people": 60,
        "duration": "3 hours",
        "recommended_actions": ["Inspect access points in Lecture Hall 2"],
        "confidence": 0.88,
        "reasoning": "Affects an entire lecture hall during classes.",
    }

    def handler(_request: httpx.Request) -> httpx.Response:
        calls["count"] += 1
        if calls["count"] == 1:
            return httpx.Response(503, json={"error": "temporary overload"})
        return httpx.Response(200, json=_gemini_payload(valid))

    app = create_app()
    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_complaint_analyzer] = lambda: ComplaintAnalyzer(
        LLMService(_make_settings(llm_max_retries=1), http_client=mock_client)
    )

    client = TestClient(app)
    resp = client.post(
        "/analyze",
        json={"title": "Wi-Fi down", "description": "60 students disconnected in Lecture Hall 2."},
    )
    assert resp.status_code == 200
    assert calls["count"] == 2
    assert resp.json()["category"] == "infrastructure"
    assert resp.json()["department"] == "it_support"


def test_analyze_does_not_retry_404() -> None:
    calls = {"count": 0}

    def handler(_request: httpx.Request) -> httpx.Response:
        calls["count"] += 1
        return httpx.Response(404, json={"error": {"message": "model not found"}})

    app = create_app()
    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_complaint_analyzer] = lambda: ComplaintAnalyzer(
        LLMService(_make_settings(llm_max_retries=2), http_client=mock_client)
    )

    client = TestClient(app)
    resp = client.post(
        "/analyze",
        json={"title": "Wi-Fi down", "description": "No Wi-Fi in Lecture Hall 2."},
    )
    assert resp.status_code == 502
    assert resp.json()["error"] == "llm_provider_error"
    assert calls["count"] == 1


def test_analyze_rejects_blank_input_with_422() -> None:
    app = create_app()
    client = TestClient(app)
    resp = client.post("/analyze", json={"title": "   ", "description": "Valid text"})
    assert resp.status_code == 422
