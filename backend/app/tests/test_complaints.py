import httpx

from app.tests.conftest import (
    DEFAULT_ANALYSIS,
    admin_headers,
    auth_headers,
    create_complaint,
    register,
)


def test_create_complaint_calls_ai_and_stores_analysis(client, ai):
    student = register(client, "a@example.com")
    headers = auth_headers(student["access_token"])

    response = client.post(
        "/api/complaints",
        headers=headers,
        json={
            "title": "Water supply problem",
            "description": "Water supply has stopped in Hostel Block B.",
            "location": "Hostel Block B",
        },
    )
    assert response.status_code == 201

    body = response.json()
    assert body["status"] == "submitted"
    assert body["ai_status"] == "completed"
    assert body["submitted_by_id"] == student["user"]["id"]
    assert body["incident_id"] is None
    analysis = body["analysis"]
    assert analysis["category"] == "maintenance"
    assert analysis["priority"] == "critical"
    assert analysis["department"] == "facilities"
    assert analysis["affected_people"] == 20
    assert analysis["recommended_actions"] == [
        "Inspect the water supply system",
        "Notify hostel administration",
    ]
    assert analysis["confidence"] == 0.92

    assert ai.analyze_calls == [
        {
            "title": "Water supply problem",
            "description": "Water supply has stopped in Hostel Block B.",
            "location": "Hostel Block B",
        }
    ]


def test_ai_unavailable_still_saves_complaint_as_failed(client, ai):
    student = register(client, "a@example.com")
    ai.analyze_error = httpx.ConnectError("connection refused")

    response = client.post(
        "/api/complaints",
        headers=auth_headers(student["access_token"]),
        json={
            "title": "Broken light",
            "description": "The corridor light is broken.",
            "location": "Block A",
        },
    )
    assert response.status_code == 201
    body = response.json()
    assert body["ai_status"] == "failed"
    assert body["analysis"] is None


def test_ai_invalid_enum_response_marks_analysis_failed(client, ai):
    student = register(client, "a@example.com")
    ai.analyze_payload = dict(DEFAULT_ANALYSIS, category="not_a_category")

    body = create_complaint(client, student["access_token"])
    assert body["ai_status"] == "failed"
    assert body["analysis"] is None


def test_retry_analysis_after_failure(client, ai):
    student = register(client, "a@example.com")
    headers = auth_headers(student["access_token"])
    ai.analyze_error = httpx.ReadTimeout("timeout")

    complaint = create_complaint(client, student["access_token"])
    assert complaint["ai_status"] == "failed"

    ai.analyze_error = None
    retry = client.post(f"/api/complaints/{complaint['id']}/analyze", headers=headers)
    assert retry.status_code == 200
    body = retry.json()
    assert body["ai_status"] == "completed"
    assert body["analysis"]["priority"] == "critical"


def test_retry_analysis_returns_503_when_ai_fails(client, ai):
    student = register(client, "a@example.com")
    headers = auth_headers(student["access_token"])
    ai.analyze_error = httpx.ConnectError("down")

    complaint = create_complaint(client, student["access_token"])
    retry = client.post(f"/api/complaints/{complaint['id']}/analyze", headers=headers)
    assert retry.status_code == 503
    assert retry.json()["detail"]["code"] == "AI_SERVICE_UNAVAILABLE"


def test_student_cannot_access_other_students_complaint(client):
    a = register(client, "a@example.com")
    b = register(client, "b@example.com")
    complaint = create_complaint(client, a["access_token"])
    b_headers = auth_headers(b["access_token"])

    assert client.get(f"/api/complaints/{complaint['id']}", headers=b_headers).status_code == 404
    patch = client.patch(
        f"/api/complaints/{complaint['id']}",
        headers=b_headers,
        json={"title": "Hacked"},
    )
    assert patch.status_code == 404
    delete = client.delete(f"/api/complaints/{complaint['id']}", headers=b_headers)
    assert delete.status_code == 404

    listing = client.get("/api/complaints", headers=b_headers)
    assert listing.status_code == 200
    assert listing.json()["total"] == 0


def test_complaint_list_scoping_and_filters(client, db, ai):
    a = register(client, "a@example.com")
    b = register(client, "b@example.com")
    admin = admin_headers(client, db)

    first = create_complaint(client, a["access_token"], title="Complaint A1")
    ai.analyze_payload = dict(DEFAULT_ANALYSIS, priority="low", department="security")
    second = create_complaint(client, a["access_token"], title="Complaint A2")
    ai.analyze_payload = dict(DEFAULT_ANALYSIS)
    create_complaint(client, b["access_token"], title="Complaint B1")

    a_list = client.get("/api/complaints", headers=auth_headers(a["access_token"])).json()
    assert a_list["total"] == 2
    assert a_list["limit"] == 50
    assert a_list["offset"] == 0

    all_list = client.get("/api/complaints", headers=admin).json()
    assert all_list["total"] == 3

    filtered = client.get(
        "/api/complaints?priority=low&department=security", headers=admin
    ).json()
    assert filtered["total"] == 1
    assert filtered["items"][0]["id"] == second["id"]

    paginated = client.get("/api/complaints?limit=1&offset=1", headers=admin).json()
    assert len(paginated["items"]) == 1
    assert paginated["total"] == 3
    assert first["id"] not in [item["id"] for item in paginated["items"]]


def test_student_can_edit_own_fields_but_not_status(client):
    a = register(client, "a@example.com")
    headers = auth_headers(a["access_token"])
    complaint = create_complaint(client, a["access_token"])

    ok = client.patch(
        f"/api/complaints/{complaint['id']}",
        headers=headers,
        json={"title": "Updated title"},
    )
    assert ok.status_code == 200
    assert ok.json()["title"] == "Updated title"

    forbidden = client.patch(
        f"/api/complaints/{complaint['id']}",
        headers=headers,
        json={"status": "under_review"},
    )
    assert forbidden.status_code == 403
    assert forbidden.json()["detail"]["code"] == "FORBIDDEN"


def test_admin_status_transitions_and_history(client, db):
    a = register(client, "a@example.com")
    admin = admin_headers(client, db)
    complaint = create_complaint(client, a["access_token"])

    reviewed = client.patch(
        f"/api/complaints/{complaint['id']}",
        headers=admin,
        json={"status": "under_review"},
    )
    assert reviewed.status_code == 200
    assert reviewed.json()["status"] == "under_review"

    invalid = client.patch(
        f"/api/complaints/{complaint['id']}",
        headers=admin,
        json={"status": "submitted"},
    )
    assert invalid.status_code == 409
    assert invalid.json()["detail"]["code"] == "INVALID_STATE_TRANSITION"

    rejected = client.patch(
        f"/api/complaints/{complaint['id']}",
        headers=admin,
        json={"status": "rejected"},
    )
    assert rejected.status_code == 200

    db.expire_all()
    from sqlalchemy import select
    from app.database.models import StatusHistory

    rows = db.scalars(
        select(StatusHistory)
        .where(StatusHistory.complaint_id == __import__("uuid").UUID(complaint["id"]))
        .order_by(StatusHistory.created_at)
    ).all()
    assert [row.to_status for row in rows] == ["submitted", "under_review", "rejected"]


def test_delete_rules(client, db):
    a = register(client, "a@example.com")
    headers = auth_headers(a["access_token"])
    complaint = create_complaint(client, a["access_token"])

    deleted = client.delete(f"/api/complaints/{complaint['id']}", headers=headers)
    assert deleted.status_code == 204
    assert client.get(f"/api/complaints/{complaint['id']}", headers=headers).status_code == 404

    admin = admin_headers(client, db)
    another = create_complaint(client, a["access_token"], title="Another")
    reviewed = client.patch(
        f"/api/complaints/{another['id']}", headers=admin, json={"status": "under_review"}
    )
    assert reviewed.status_code == 200
    denied = client.delete(f"/api/complaints/{another['id']}", headers=headers)
    assert denied.status_code == 409
    assert denied.json()["detail"]["code"] == "INVALID_STATE"


def test_complaint_validation_errors(client):
    student = register(client, "a@example.com")
    response = client.post(
        "/api/complaints",
        headers=auth_headers(student["access_token"]),
        json={"title": "", "description": "x"},
    )
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert detail["code"] == "VALIDATION_ERROR"
    fields = {item["field"] for item in detail["fields"]}
    assert "title" in fields and "location" in fields


def test_unknown_route_error_shape(client):
    response = client.get("/api/does-not-exist")
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "NOT_FOUND"
