import httpx

from app.tests.conftest import (
    DEFAULT_ANALYSIS,
    admin_headers,
    auth_headers,
    create_complaint,
    register,
)


def test_ai_analysis_ignores_unknown_fields_and_defaults(client, ai):
    student = register(client, "a@example.com")
    ai.analyze_payload = {
        "category": "safety",
        "subcategory": "lighting",
        "priority": "high",
        "department": "security",
        "summary": "Dark corridor.",
        "confidence": 0.8,
        "unexpected_field": {"nested": True},
    }

    body = create_complaint(client, student["access_token"])
    assert body["ai_status"] == "completed"
    assert body["analysis"]["recommended_actions"] == []
    assert body["analysis"]["reasoning"] == ""
    assert body["analysis"]["affected_people"] is None
    assert body["analysis"]["duration"] is None


def test_ai_invalid_json_marks_failed(client, ai):
    student = register(client, "a@example.com")
    ai.analyze_raw = b"<html>not json</html>"

    body = create_complaint(client, student["access_token"])
    assert body["ai_status"] == "failed"
    assert body["analysis"] is None


def test_ai_http_error_marks_failed(client, ai):
    student = register(client, "a@example.com")
    ai.analyze_status_code = 500

    body = create_complaint(client, student["access_token"])
    assert body["ai_status"] == "failed"
    assert body["analysis"] is None


def test_ai_confidence_out_of_range_marks_failed(client, ai):
    student = register(client, "a@example.com")
    ai.analyze_payload = dict(DEFAULT_ANALYSIS, confidence=1.5)

    body = create_complaint(client, student["access_token"])
    assert body["ai_status"] == "failed"


def test_duplicate_detection_flow(client, db, ai):
    a = register(client, "a@example.com")
    b = register(client, "b@example.com")
    original = create_complaint(client, a["access_token"], title="No water in Block B")
    other = create_complaint(client, b["access_token"], title="Block B has no water")
    admin = admin_headers(client, db)

    ai.duplicate_response = {
        "matches": [
            {"complaint_id": original["id"], "similarity": 0.9},
            {"complaint_id": other["id"], "similarity": 0.99},
            {"complaint_id": "00000000-0000-0000-0000-000000000000", "similarity": 0.8},
        ]
    }
    detect = client.post(
        f"/api/complaints/{other['id']}/duplicates/detect",
        headers=auth_headers(b["access_token"]),
    )
    assert detect.status_code == 200
    matches = detect.json()["matches"]
    assert len(matches) == 1
    match = matches[0]
    assert match["duplicate_of_id"] == original["id"]
    assert match["status"] == "pending"
    assert match["similarity"] == 0.9
    assert match["duplicate_of"]["title"] == "No water in Block B"
    assert match["duplicate_of"]["submitted_by_id"] == a["user"]["id"]

    # Both complaints are still present; nothing was deleted or merged.
    assert client.get(
        f"/api/complaints/{original['id']}", headers=auth_headers(a["access_token"])
    ).status_code == 200

    # Re-running detection does not duplicate stored matches.
    again = client.post(
        f"/api/complaints/{other['id']}/duplicates/detect",
        headers=auth_headers(b["access_token"]),
    )
    assert again.status_code == 200
    assert len(again.json()["matches"]) == 1

    # Student cannot review a match.
    student_review = client.patch(
        f"/api/duplicates/{match['id']}",
        headers=auth_headers(a["access_token"]),
        json={"status": "confirmed"},
    )
    assert student_review.status_code == 403

    # Admin confirms the match; the decision is recorded.
    confirmed = client.patch(
        f"/api/duplicates/{match['id']}",
        headers=admin,
        json={"status": "confirmed"},
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["status"] == "confirmed"
    assert confirmed.json()["reviewed_by_id"] is not None
    assert confirmed.json()["reviewed_at"] is not None

    # Another student cannot see these duplicates.
    c = register(client, "c@example.com")
    hidden = client.get(
        f"/api/complaints/{other['id']}/duplicates",
        headers=auth_headers(c["access_token"]),
    )
    assert hidden.status_code == 404


def test_duplicate_detection_drops_low_similarity(client, ai):
    a = register(client, "a@example.com")
    b = register(client, "b@example.com")
    first = create_complaint(client, a["access_token"])
    second = create_complaint(client, b["access_token"], title="Different issue")
    ai.duplicate_response = {
        "matches": [{"complaint_id": first["id"], "similarity": 0.2}]
    }
    response = client.post(
        f"/api/complaints/{second['id']}/duplicates/detect",
        headers=auth_headers(b["access_token"]),
    )
    assert response.status_code == 200
    assert response.json()["matches"] == []


def test_duplicate_detection_handles_ai_failure(client, ai):
    a = register(client, "a@example.com")
    b = register(client, "b@example.com")
    create_complaint(client, a["access_token"])
    second = create_complaint(client, b["access_token"], title="Other")
    ai.duplicate_error = httpx.ConnectError("down")

    response = client.post(
        f"/api/complaints/{second['id']}/duplicates/detect",
        headers=auth_headers(b["access_token"]),
    )
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "AI_SERVICE_UNAVAILABLE"
