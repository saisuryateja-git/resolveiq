import uuid

from app.tests.conftest import (
    admin_headers,
    auth_headers,
    create_complaint,
    register,
)


def _setup_incident(client, db):
    student = register(client, "a@example.com")
    admin = admin_headers(client, db)
    complaint = create_complaint(client, student["access_token"])
    incident = client.post(
        "/api/incidents",
        headers=admin,
        json={
            "title": "Water outage",
            "description": "No water.",
            "priority": "critical",
            "department": "facilities",
            "complaint_ids": [complaint["id"]],
        },
    ).json()
    return student, admin, incident


def test_student_cannot_create_assignment(client, db):
    student, incident = None, None
    a = register(client, "a@example.com")
    admin = admin_headers(client, db)
    complaint = create_complaint(client, a["access_token"])
    incident = client.post(
        "/api/incidents",
        headers=admin,
        json={
            "title": "Water outage",
            "description": "No water.",
            "priority": "high",
            "department": "facilities",
            "complaint_ids": [complaint["id"]],
        },
    ).json()
    response = client.post(
        "/api/assignments",
        headers=auth_headers(a["access_token"]),
        json={"incident_id": incident["id"], "assignee_name": "Ravi"},
    )
    assert response.status_code == 403


def test_create_assignment_moves_open_incident_to_in_progress(client, db):
    student, admin, incident = _setup_incident(client, db)
    response = client.post(
        "/api/assignments",
        headers=admin,
        json={
            "incident_id": incident["id"],
            "assignee_name": "Ravi Kumar",
            "assignee_contact": "ravi@example.com",
            "notes": "Check the pump room first.",
        },
    )
    assert response.status_code == 201
    assignment = response.json()
    assert assignment["status"] == "assigned"
    assert assignment["department"] == "facilities"
    assert assignment["assigned_by_id"] is not None

    refreshed = client.get(f"/api/incidents/{incident['id']}", headers=admin).json()
    assert refreshed["status"] == "in_progress"


def test_assignment_status_transitions(client, db):
    student, admin, incident = _setup_incident(client, db)
    assignment = client.post(
        "/api/assignments",
        headers=admin,
        json={"incident_id": incident["id"], "assignee_name": "Ravi"},
    ).json()

    in_progress = client.patch(
        f"/api/assignments/{assignment['id']}",
        headers=admin,
        json={"status": "in_progress"},
    )
    assert in_progress.status_code == 200
    completed = client.patch(
        f"/api/assignments/{assignment['id']}",
        headers=admin,
        json={"status": "completed", "notes": "Fixed"},
    )
    assert completed.status_code == 200
    assert completed.json()["completed_at"] is not None

    invalid = client.patch(
        f"/api/assignments/{assignment['id']}",
        headers=admin,
        json={"status": "assigned"},
    )
    assert invalid.status_code == 409
    assert invalid.json()["detail"]["code"] == "INVALID_STATE_TRANSITION"

    # Completing an assignment does not resolve the incident automatically.
    incident_now = client.get(f"/api/incidents/{incident['id']}", headers=admin).json()
    assert incident_now["status"] == "in_progress"


def test_assignment_on_closed_incident_rejected(client, db):
    student, admin, incident = _setup_incident(client, db)
    closed = client.patch(
        f"/api/incidents/{incident['id']}/status",
        headers=admin,
        json={"status": "closed"},
    )
    assert closed.status_code == 200
    response = client.post(
        "/api/assignments",
        headers=admin,
        json={"incident_id": incident["id"], "assignee_name": "Ravi"},
    )
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "INVALID_STATE"


def test_assignment_invalid_user_and_not_found(client, db):
    student, admin, incident = _setup_incident(client, db)
    bad_user = client.post(
        "/api/assignments",
        headers=admin,
        json={
            "incident_id": incident["id"],
            "assignee_name": "Ravi",
            "assigned_to_user_id": str(uuid.uuid4()),
        },
    )
    assert bad_user.status_code == 422
    assert bad_user.json()["detail"]["code"] == "VALIDATION_ERROR"

    missing_incident = client.post(
        "/api/assignments",
        headers=admin,
        json={"incident_id": str(uuid.uuid4()), "assignee_name": "Ravi"},
    )
    assert missing_incident.status_code == 404

    missing_assignment = client.patch(
        f"/api/assignments/{uuid.uuid4()}",
        headers=admin,
        json={"status": "completed"},
    )
    assert missing_assignment.status_code == 404


def test_assignment_list_scoping(client, db):
    student, admin, incident = _setup_incident(client, db)
    client.post(
        "/api/assignments",
        headers=admin,
        json={"incident_id": incident["id"], "assignee_name": "Ravi"},
    )

    own = client.get(
        "/api/assignments", headers=auth_headers(student["access_token"])
    ).json()
    assert own["total"] == 1

    other = register(client, "z@example.com")
    other_list = client.get(
        "/api/assignments", headers=auth_headers(other["access_token"])
    ).json()
    assert other_list["total"] == 0

    admin_list = client.get("/api/assignments", headers=admin).json()
    assert admin_list["total"] == 1
    assert admin_list["items"][0]["assignee_name"] == "Ravi"

    filtered = client.get("/api/assignments?status=cancelled", headers=admin).json()
    assert filtered["total"] == 0
