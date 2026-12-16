from app.tests.conftest import (
    DEFAULT_ANALYSIS,
    admin_headers,
    auth_headers,
    create_complaint,
    register,
)


def test_analytics_require_admin(client, db):
    student = register(client, "a@example.com")
    headers = auth_headers(student["access_token"])
    for path in (
        "/api/analytics/overview",
        "/api/analytics/departments",
        "/api/analytics/trends",
    ):
        response = client.get(path, headers=headers)
        assert response.status_code == 403
        assert response.json()["detail"]["code"] == "FORBIDDEN"


def test_analytics_empty_database(client, db):
    admin = admin_headers(client, db)
    overview = client.get("/api/analytics/overview", headers=admin)
    assert overview.status_code == 200
    body = overview.json()
    assert body["total_complaints"] == 0
    assert body["complaints_by_status"]["submitted"] == 0
    assert body["complaints_by_status"]["closed"] == 0
    assert body["complaints_by_priority"] == {}
    assert body["complaints_by_department"] == {}
    assert body["ai_analysis"] == {"pending": 0, "completed": 0, "failed": 0}
    assert body["total_incidents"] == 0
    assert body["resolution_rate"] == 0.0
    assert body["average_resolution_hours"] is None

    depts = client.get("/api/analytics/departments", headers=admin)
    assert depts.status_code == 200
    assert depts.json()["departments"] == []

    trends = client.get("/api/analytics/trends?days=7", headers=admin)
    assert trends.status_code == 200
    t = trends.json()
    assert t["days"] == 7
    assert len(t["series"]) == 7
    assert sum(point["complaints"] for point in t["series"]) == 0


def test_analytics_reflect_real_records(client, db, ai):
    a = register(client, "a@example.com")
    b = register(client, "b@example.com")
    admin = admin_headers(client, db)

    c1 = create_complaint(client, a["access_token"], title="Water problem")
    ai.analyze_payload = dict(
        DEFAULT_ANALYSIS, priority="low", department="security", category="safety"
    )
    c2 = create_complaint(client, b["access_token"], title="Dark corridor")

    ai.analyze_error = __import__("httpx").ConnectError("down")
    c3 = create_complaint(client, a["access_token"], title="Unanalyzed issue")
    assert c3["ai_status"] == "failed"
    # Recover the fake AI so duplicate/retry calls are not affected.
    ai.analyze_error = None

    incident = client.post(
        "/api/incidents",
        headers=admin,
        json={
            "title": "Water outage",
            "description": "Block B has no water.",
            "priority": "critical",
            "department": "facilities",
            "complaint_ids": [c1["id"], c2["id"]],
        },
    ).json()
    client.post(
        "/api/assignments",
        headers=admin,
        json={"incident_id": incident["id"], "assignee_name": "Ravi"},
    )
    client.patch(
        f"/api/incidents/{incident['id']}/status",
        headers=admin,
        json={"status": "resolved"},
    )

    overview = client.get("/api/analytics/overview", headers=admin).json()
    assert overview["total_complaints"] == 3
    assert overview["complaints_by_status"]["resolved"] == 2
    assert overview["complaints_by_status"]["submitted"] == 1
    assert overview["complaints_by_priority"] == {"critical": 1, "low": 1}
    assert overview["complaints_by_department"] == {"facilities": 1, "security": 1}
    assert overview["ai_analysis"] == {"pending": 0, "completed": 2, "failed": 1}
    assert overview["total_incidents"] == 1
    assert overview["incidents_by_status"]["resolved"] == 1
    assert overview["total_assignments"] == 1
    assert overview["assignments_by_status"]["assigned"] == 1
    assert overview["resolved_incidents"] == 1
    assert overview["resolution_rate"] == 1.0
    assert overview["average_resolution_hours"] is not None

    departments = client.get("/api/analytics/departments", headers=admin).json()
    rows = {row["department"]: row for row in departments["departments"]}
    assert rows["facilities"]["complaints"] == 1
    assert rows["facilities"]["incidents"] == 1
    assert rows["facilities"]["resolved_incidents"] == 1
    assert rows["facilities"]["open_incidents"] == 0
    assert rows["facilities"]["assignments"] == 1
    assert rows["security"]["complaints"] == 1
    assert rows["security"]["incidents"] == 0

    trends = client.get("/api/analytics/trends?days=30", headers=admin).json()
    assert len(trends["series"]) == 30
    assert trends["series"][-1]["complaints"] == 3
    assert trends["series"][-1]["incidents"] == 1
    assert trends["series"][-1]["resolved_incidents"] == 1


def test_analytics_trends_validation(client, db):
    admin = admin_headers(client, db)
    assert client.get("/api/analytics/trends?days=0", headers=admin).status_code == 422
    assert client.get("/api/analytics/trends?days=400", headers=admin).status_code == 422
