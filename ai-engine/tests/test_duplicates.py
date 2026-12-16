"""Tests for POST /detect-duplicates endpoint."""

from __future__ import annotations

from dataclasses import replace

import httpx
from fastapi.testclient import TestClient

from app.api.routes.duplicates import get_duplicate_service
from app.core.config import Settings
from app.main import create_app
from app.services.duplicate_detection import DuplicateDetectionService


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


def test_detect_duplicates_backend_nested_format_and_clamps_negative_similarity() -> None:
    # 3 texts embedded: target + complaint 222 (similar) + complaint 333 (opposite -> clamped to 0.0)
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "embeddings": [
                    {"values": [1.0, 0.0, 0.0]},        # target
                    {"values": [0.95, 0.31, 0.0]},      # ~0.9507 cosine sim
                    {"values": [-1.0, 0.0, 0.0]},       # -1.0 cosine sim -> clamped to 0.0
                ]
            },
        )

    app = create_app()
    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_duplicate_service] = lambda: DuplicateDetectionService(
        _make_settings(), http_client=mock_client
    )

    target_uuid = "11111111-1111-1111-1111-111111111111"
    match_uuid = "22222222-2222-2222-2222-222222222222"
    opposite_uuid = "33333333-3333-3333-3333-333333333333"

    client = TestClient(app)
    resp = client.post(
        "/detect-duplicates",
        json={
            "complaint": {
                "id": target_uuid,
                "title": "Water supply problem",
                "description": "No water in Hostel Block B.",
                "location": "Hostel Block B",
            },
            "existing_complaints": [
                {
                    "id": target_uuid,  # self-ID should be automatically excluded
                    "title": "Water supply problem",
                    "description": "No water in Hostel Block B.",
                    "location": "Hostel Block B",
                },
                {
                    "id": match_uuid,
                    "title": "Water issue",
                    "description": "Water supply stopped in Block B.",
                    "location": "Hostel Block B",
                },
                {
                    "id": opposite_uuid,
                    "title": "Bus delay",
                    "description": "Morning shuttle arrived late.",
                    "location": "Main Gate",
                },
            ],
        },
    )
    assert resp.status_code == 200
    matches = resp.json()["matches"]
    assert len(matches) == 2
    assert matches[0]["complaint_id"] == match_uuid
    assert matches[0]["is_potential_duplicate"] is True
    assert matches[0]["similarity"] > 0.90
    assert matches[1]["complaint_id"] == opposite_uuid
    assert matches[1]["is_potential_duplicate"] is False
    assert matches[1]["similarity"] == 0.0


def test_detect_duplicates_flat_request_and_precomputed_embeddings() -> None:
    captured_request_count = {"texts": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        import json

        payload = json.loads(request.content.decode("utf-8"))
        captured_request_count["texts"] = len(payload["requests"])
        return httpx.Response(200, json={"embeddings": [{"values": [0.8, 0.6, 0.0]}]})

    app = create_app()
    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_duplicate_service] = lambda: DuplicateDetectionService(
        _make_settings(), http_client=mock_client
    )

    client = TestClient(app)
    resp = client.post(
        "/detect-duplicates",
        json={
            "title": "Water issue",
            "description": "No water in Block B.",
            "threshold": 0.95,
            "existing_complaints": [
                {
                    "id": "pre-1",
                    "title": "Water stopped",
                    "description": "Block B out of water.",
                    "embedding": [0.8, 0.6, 0.0],
                }
            ],
        },
    )
    assert resp.status_code == 200
    assert captured_request_count["texts"] == 1
    matches = resp.json()["matches"]
    assert matches[0]["complaint_id"] == "pre-1"
    assert matches[0]["similarity"] == 1.0
    assert matches[0]["is_potential_duplicate"] is True


def test_detect_duplicates_empty_existing_returns_empty_matches() -> None:
    app = create_app()
    app.dependency_overrides[get_duplicate_service] = lambda: DuplicateDetectionService(
        _make_settings(embedding_api_key="")
    )

    client = TestClient(app)
    resp = client.post(
        "/detect-duplicates",
        json={
            "complaint": {
                "id": "11111111-1111-1111-1111-111111111111",
                "title": "Water issue",
                "description": "No water in Block B.",
                "location": "Hostel Block B",
            },
            "existing_complaints": [],
        },
    )
    assert resp.status_code == 200
    assert resp.json() == {"matches": []}


def test_detect_duplicates_missing_key_returns_503() -> None:
    app = create_app()
    app.dependency_overrides[get_duplicate_service] = lambda: DuplicateDetectionService(
        _make_settings(embedding_api_key="")
    )

    client = TestClient(app)
    resp = client.post(
        "/detect-duplicates",
        json={
            "title": "Water issue",
            "description": "No water in Block B.",
            "existing_complaints": [
                {"id": "123", "title": "Water", "description": "No water."}
            ],
        },
    )
    assert resp.status_code == 503
    assert resp.json()["error"] == "ai_service_not_configured"


def test_detect_duplicates_timeout_returns_504() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    app = create_app()
    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_duplicate_service] = lambda: DuplicateDetectionService(
        _make_settings(), http_client=mock_client
    )

    client = TestClient(app)
    resp = client.post(
        "/detect-duplicates",
        json={
            "title": "Water issue",
            "description": "No water in Block B.",
            "existing_complaints": [
                {"id": "123", "title": "Water", "description": "No water."}
            ],
        },
    )
    assert resp.status_code == 504
    assert resp.json()["error"] == "embedding_timeout"
