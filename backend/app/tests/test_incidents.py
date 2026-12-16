import uuid

from sqlalchemy import select

from app.database.models import StatusHistory
from app.tests.conftest import (
    admin_headers,
    auth_headers,
    create_complaint,
    register,
)


def _create_incident(client, admin, complaint_ids, **overrides):
    payload = {
        "title": "Hostel Block B water outage",
        "description": "No water supply for two days.",
        "category": "maintenance",
        "priority": "critical",
        "department": "facilities",
        "complaint_ids": complaint_ids,
    }
    payload.update(overrides)
    return client.post("/api/incidents", headers=admin, json=payload)


def test_student_cannot_create_incident(client, db):
    student = register(client, "a@example.com")
    complaint = create_complaint(client, student["access_token"])
    response = _create_incident(
        client, auth_headers(student["access_token"]), [complaint["id"]]
    )
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "FORBIDDEN"


def test_admin_creates_incident_preserves_complaints(client, db):
    a = register(client, "a@example.com", "Asha")
    b = register(client, "b@example.com", "Bala")
    admin = admin_headers(client, db)
    c1 = create_complaint(client, a["access_token"], title="No water")
    c2 = create_complaint(client, b["access_token"], title="Water outage")
    original_ids = {c1["id"], c2["id"]}
    original_reporters = {c1["submitted_by_id"], c2["submitted_by_id"]}

    response = _create_incident(client, admin, [c1["id"], c2["id"]])
    assert response.status_code == 201
    incident = response.json()
    assert incident["status"] == "open"
    assert incident["priority"] == "critical"
    assert incident["approved_by_id"] is not None
    assert len(incident["complaints"]) == 2
    returned = {c["id"]: c for c in incident["complaints"]}
    assert set(returned) == original_ids
    assert {c["submitted_by_id"] for c in returned.values()} == original_reporters
    assert all(c["status"] == "in_incident" for c in returned.values())
    assert all(c["incident_id"] == incident["id"] for c in returned.values())

    # Re-linking the same complaint conflicts.
    duplicate = _create_incident(client, admin, [c1["id"]])
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"]["code"] == "CONFLICT"

    # Missing complaint id returns 404.
    missing = _create_incident(client, admin, [str(uuid.uuid4())])
    assert missing.status_code == 404
    assert missing.json()["detail"]["code"] == "NOT_FOUND"


def test_cannot_incident_rejected_complaint(client, db):
    student = register(client, "a@example.com")
    admin = admin_headers(client, db)
    complaint = create_complaint(client, student["access_token"])
    client.patch(
        f"/api/complaints/{complaint['id']}",
        headers=admin,
        json={"status": "rejected"},
    )
    response = _create_incident(client, admin, [complaint["id"]])
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "INVALID_STATE"


def test_incident_status_lifecycle_and_history(client, db):
    student = register(client, "a@example.com")
    admin = admin_headers(client, db)
    complaint = create_complaint(client, student["access_token"])
    incident = _create_incident(client, admin, [complaint["id"]]).json()
    incident_id = incident["id"]

    in_progress = client.patch(
        f"/api/incidents/{incident_id}/status",
        headers=admin,
        json={"status": "in_progress", "note": "Team dispatched"},
    )
    assert in_progress.status_code == 200
    assert in_progress.json()["status"] == "in_progress"
    assert in_progress.json()["complaints"][0]["status"] == "in_incident"

    resolved = client.patch(
        f"/api/incidents/{incident_id}/status",
        headers=admin,
        json={"status": "resolved"},
    )
    assert resolved.status_code == 200
    body = resolved.json()
    assert body["status"] == "resolved"
    assert body["resolved_at"] is not None
    assert body["complaints"][0]["status"] == "resolved"

    closed = client.patch(
        f"/api/incidents/{incident_id}/status",
        headers=admin,
        json={"status": "closed"},
    )
    assert closed.status_code == 200
    assert closed.json()["complaints"][0]["status"] == "closed"

    terminal = client.patch(
        f"/api/incidents/{incident_id}/status",
        headers=admin,
        json={"status": "open"},
    )
    assert terminal.status_code == 409
    assert terminal.json()["detail"]["code"] == "INVALID_STATE_TRANSITION"

    # Complaint cannot be deleted after it is linked.
    delete = client.delete(
        f"/api/complaints/{complaint['id']}",
        headers=auth_headers(student["access_token"]),
    )
    assert delete.status_code == 409

    db.expire_all()
    incident_history = db.scalars(
        select(StatusHistory)
        .where(StatusHistory.incident_id == uuid.UUID(incident_id))
        .order_by(StatusHistory.created_at)
    ).all()
    assert [row.to_status for row in incident_history] == [
        "open",
        "in_progress",
        "resolved",
        "closed",
    ]
    complaint_history = db.scalars(
        select(StatusHistory)
        .where(StatusHistory.complaint_id == uuid.UUID(complaint["id"]))
        .order_by(StatusHistory.created_at)
    ).all()
    assert [row.to_status for row in complaint_history] == [
        "submitted",
        "in_incident",
        "resolved",
        "closed",
    ]


def test_incident_visibility_for_students(client, db):
    a = register(client, "a@example.com")
    b = register(client, "b@example.com")
    c = register(client, "c@example.com")
    admin = admin_headers(client, db)
    a_complaint = create_complaint(client, a["access_token"], title="A issue")
    b_complaint = create_complaint(client, b["access_token"], title="B issue")
    incident = _create_incident(client, admin, [a_complaint["id"], b_complaint["id"]]).json()

    a_view = client.get(
        f"/api/incidents/{incident['id']}", headers=auth_headers(a["access_token"])
    )
    assert a_view.status_code == 200
    complaints = a_view.json()["complaints"]
    assert len(complaints) == 1
    assert complaints[0]["id"] == a_complaint["id"]

    c_view = client.get(
        f"/api/incidents/{incident['id']}", headers=auth_headers(c["access_token"])
    )
    assert c_view.status_code == 404

    a_list = client.get("/api/incidents", headers=auth_headers(a["access_token"])).json()
    assert a_list["total"] == 1
    c_list = client.get("/api/incidents", headers=auth_headers(c["access_token"])).json()
    assert c_list["total"] == 0
    admin_list = client.get("/api/incidents", headers=admin).json()
    assert admin_list["total"] == 1
    assert len(admin_list["items"][0]["complaints"]) == 2

    filtered = client.get("/api/incidents?status=open&department=facilities", headers=admin).json()
    assert filtered["total"] == 1
    empty = client.get("/api/incidents?status=closed", headers=admin).json()
    assert empty["total"] == 0
