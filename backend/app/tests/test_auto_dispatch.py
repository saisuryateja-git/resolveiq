import json
import logging
import uuid

import httpx
import pytest
from sqlalchemy import select

from app.core.config import get_settings
from app.database.models import StatusHistory
from app.services import whatsapp_service
from app.services.complaint_service import AUTO_DISPATCH_NOTE
from app.tests.conftest import (
    DEFAULT_ANALYSIS,
    admin_headers,
    auth_headers,
    create_complaint,
    register,
)


class FakeMetaWhatsApp:
    def __init__(self) -> None:
        self.calls: list[dict] = []
        self.status_code = 200
        self.error: Exception | None = None

    def handle(self, request: httpx.Request) -> httpx.Response:
        self.calls.append(
            {
                "url": str(request.url),
                "authorization": request.headers.get("authorization"),
                "payload": json.loads(request.content),
            }
        )
        if self.error is not None:
            raise self.error
        if self.status_code >= 400:
            return httpx.Response(self.status_code, json={"error": "graph_error"})
        return httpx.Response(
            self.status_code,
            json={"messaging_product": "whatsapp", "messages": [{"id": "wamid.test123"}]},
        )


@pytest.fixture
def whatsapp_mock(monkeypatch) -> FakeMetaWhatsApp:
    fake = FakeMetaWhatsApp()
    monkeypatch.setattr(
        whatsapp_service,
        "_make_client",
        lambda: httpx.Client(transport=httpx.MockTransport(fake.handle)),
    )
    return fake


@pytest.fixture
def env_settings(monkeypatch):
    def _configure(**overrides: str) -> None:
        for key, value in overrides.items():
            monkeypatch.setenv(key, value)
        get_settings.cache_clear()

    yield _configure
    get_settings.cache_clear()


def test_guardrailed_auto_dispatch_creates_incident_assignment_and_notifies(
    client, db, ai, whatsapp_mock, env_settings
):
    env_settings(
        AUTO_DISPATCH_ENABLED="true",
        META_ACCESS_TOKEN="secret-meta-token",
        META_PHONE_NUMBER_ID="1422572544282333",
        META_GRAPH_VERSION="v21.0",
        META_DISPATCH_TO_PHONE="+91 98765 43210",
    )
    student = register(client, "student1@example.com")
    admin = admin_headers(client, db)

    ai.analyze_payload = dict(
        DEFAULT_ANALYSIS,
        triage_mode="auto_assign_with_override",
        auto_dispatch_eligible=True,
    )

    complaint = create_complaint(client, student["access_token"])
    assert complaint["ai_status"] == "completed"
    assert complaint["status"] == "in_incident"
    assert complaint["incident_id"] is not None

    incident_res = client.get(
        f"/api/incidents/{complaint['incident_id']}", headers=admin
    )
    assert incident_res.status_code == 200
    incident = incident_res.json()
    assert incident["status"] == "in_progress"
    assert incident["approved_by_id"] is None
    assert incident["department"] == "facilities"
    assert incident["priority"] == "critical"

    assignments_res = client.get(
        f"/api/assignments?incident_id={incident['id']}", headers=admin
    )
    assert assignments_res.status_code == 200
    assignments = assignments_res.json()["items"]
    assert len(assignments) == 1
    assignment = assignments[0]
    assert assignment["notes"] == AUTO_DISPATCH_NOTE
    assert assignment["status"] == "assigned"
    assert assignment["department"] == "facilities"
    assert assignment["assignee_contact"] == "+91 98765 43210"

    db.expire_all()
    complaint_history = db.scalars(
        select(StatusHistory)
        .where(StatusHistory.complaint_id == uuid.UUID(complaint["id"]))
        .order_by(StatusHistory.created_at)
    ).all()
    assert [row.to_status for row in complaint_history] == ["submitted", "in_incident"]

    incident_history = db.scalars(
        select(StatusHistory)
        .where(StatusHistory.incident_id == uuid.UUID(incident["id"]))
        .order_by(StatusHistory.created_at)
    ).all()
    assert [row.to_status for row in incident_history] == ["open", "in_progress"]

    assert len(whatsapp_mock.calls) == 1
    call = whatsapp_mock.calls[0]
    assert call["url"] == "https://graph.facebook.com/v21.0/1422572544282333/messages"
    assert call["authorization"] == "Bearer secret-meta-token"
    assert call["payload"]["to"] == "919876543210"
    assert AUTO_DISPATCH_NOTE in call["payload"]["text"]["body"]

    # Admin override still works cleanly on both Assignment and Incident.
    override_assign = client.patch(
        f"/api/assignments/{assignment['id']}",
        headers=admin,
        json={"assignee_name": "Ramesh Plumber", "status": "completed"},
    )
    assert override_assign.status_code == 200
    assert override_assign.json()["assignee_name"] == "Ramesh Plumber"
    assert override_assign.json()["status"] == "completed"

    override_incident = client.patch(
        f"/api/incidents/{incident['id']}/status",
        headers=admin,
        json={"status": "resolved", "note": "Admin verified resolution"},
    )
    assert override_incident.status_code == 200
    assert override_incident.json()["status"] == "resolved"
    assert override_incident.json()["complaints"][0]["status"] == "resolved"


def test_auto_dispatch_skipped_when_not_eligible_or_disabled(
    client, db, ai, whatsapp_mock, env_settings
):
    student = register(client, "student2@example.com")

    # Enabled in settings, but AI marks human_review_required / not eligible.
    env_settings(
        AUTO_DISPATCH_ENABLED="true",
        META_ACCESS_TOKEN="secret-meta-token",
        META_PHONE_NUMBER_ID="1422572544282333",
        META_DISPATCH_TO_PHONE="919876543210",
    )
    ai.analyze_payload = dict(
        DEFAULT_ANALYSIS,
        confidence=0.62,
        triage_mode="human_review_required",
        auto_dispatch_eligible=False,
    )
    c1 = create_complaint(client, student["access_token"], title="Unclear issue")
    assert c1["status"] == "submitted"
    assert c1["incident_id"] is None
    assert whatsapp_mock.calls == []

    # AI marks eligible, but AUTO_DISPATCH_ENABLED=false.
    env_settings(AUTO_DISPATCH_ENABLED="false")
    ai.analyze_payload = dict(
        DEFAULT_ANALYSIS,
        triage_mode="auto_assign_with_override",
        auto_dispatch_eligible=True,
    )
    c2 = create_complaint(client, student["access_token"], title="Clear issue")
    assert c2["status"] == "submitted"
    assert c2["incident_id"] is None
    assert whatsapp_mock.calls == []


def test_manual_assignment_sends_whatsapp_and_swallows_errors(
    client, db, whatsapp_mock, env_settings, caplog
):
    env_settings(
        AUTO_DISPATCH_ENABLED="false",
        META_ACCESS_TOKEN="super-secret-token-value",
        META_PHONE_NUMBER_ID="1422572544282333",
        META_GRAPH_VERSION="v21.0",
        META_DISPATCH_TO_PHONE="",
    )
    student = register(client, "s@example.com")
    admin = admin_headers(client, db)
    complaint = create_complaint(client, student["access_token"])
    incident = client.post(
        "/api/incidents",
        headers=admin,
        json={
            "title": "Pump failure",
            "description": "Main pump tripped",
            "category": "maintenance",
            "priority": "high",
            "department": "facilities",
            "complaint_ids": [complaint["id"]],
        },
    ).json()

    # Email contact without fallback phone should not call Meta API.
    res_email = client.post(
        "/api/assignments",
        headers=admin,
        json={
            "incident_id": incident["id"],
            "assignee_name": "Ravi",
            "assignee_contact": "ravi@example.com",
        },
    )
    assert res_email.status_code == 201
    assert whatsapp_mock.calls == []

    # Valid phone contact sends WhatsApp notification.
    res_phone = client.post(
        "/api/assignments",
        headers=admin,
        json={
            "incident_id": incident["id"],
            "assignee_name": "Suresh",
            "assignee_contact": "+91-99887-76655",
            "notes": "Urgent check",
        },
    )
    assert res_phone.status_code == 201
    assert len(whatsapp_mock.calls) == 1
    assert whatsapp_mock.calls[0]["payload"]["to"] == "919988776655"

    # Network failure or 500 error from Meta Graph API must not break assignment creation or leak secrets.
    whatsapp_mock.error = httpx.ConnectError("meta unreachable")
    with caplog.at_level(logging.WARNING, logger="resolveiq.whatsapp"):
        res_fail = client.post(
            "/api/assignments",
            headers=admin,
            json={
                "incident_id": incident["id"],
                "assignee_name": "Backup Tech",
                "assignee_contact": "919111222333",
            },
        )
    assert res_fail.status_code == 201
    assert "super-secret-token-value" not in caplog.text
