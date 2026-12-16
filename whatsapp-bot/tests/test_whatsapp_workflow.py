"""End-to-end tests for Meta WhatsApp webhook, relevancy queue, email logging, plumber dispatch, and 'dn' resolution."""

from __future__ import annotations

import os
from pathlib import Path

from fastapi.testclient import TestClient


def _build_client(tmp_path: Path) -> TestClient:
    db_file = tmp_path / "test_resolveiq.db"
    os.environ["DATABASE_URL"] = f"sqlite:///{db_file.as_posix()}"
    os.environ["META_VERIFY_TOKEN"] = "test_verify_123"
    os.environ["META_ACCESS_TOKEN"] = ""
    os.environ["META_PHONE_NUMBER_ID"] = ""

    from app.core.config import get_settings
    from app.db.models import init_db
    from app.main import create_app

    get_settings.cache_clear()
    init_db(os.environ["DATABASE_URL"])
    app = create_app()
    return TestClient(app)


def test_meta_webhook_verification(tmp_path: Path) -> None:
    with _build_client(tmp_path) as client:
        ok = client.get(
            "/api/whatsapp/webhook",
            params={
                "hub.mode": "subscribe",
                "hub.verify_token": "test_verify_123",
                "hub.challenge": "987654321",
            },
        )
        assert ok.status_code == 200
        assert ok.text == "987654321"

        bad = client.get(
            "/api/whatsapp/webhook",
            params={
                "hub.mode": "subscribe",
                "hub.verify_token": "wrong_token",
                "hub.challenge": "987654321",
            },
        )
        assert bad.status_code == 403


def test_whatsapp_plumbing_dispatch_and_dn_resolution(tmp_path: Path) -> None:
    with _build_client(tmp_path) as client:
        # 1. Customer sends water leakage complaint via Meta WhatsApp webhook
        meta_customer_payload = {
            "entry": [
                {
                    "changes": [
                        {
                            "value": {
                                "contacts": [{"wa_id": "919876543210", "profile": {"name": "Aarav"}}],
                                "messages": [
                                    {
                                        "from": "919876543210",
                                        "type": "text",
                                        "text": {
                                            "body": "Urgent water leakage from pipe in Hostel Block B washroom."
                                        },
                                    }
                                ],
                            }
                        }
                    ]
                }
            ]
        }
        res = client.post("/api/whatsapp/webhook", json=meta_customer_payload)
        assert res.status_code == 200
        body = res.json()
        assert body["processed_count"] == 1
        result = body["results"][0]
        assert result["action"] == "complaint_logged"
        assert result["department_id"] == "facilities"
        assert result["specialty"] == "plumbing"
        assert result["email_sent_to"] == "plumbing-facilities@woxsen.edu.in"
        assert result["assigned_worker"] == "Teammate (Plumber)"
        assert result["status"] == "dispatched"
        ticket_code = result["ticket_code"]

        # Verify plumber is now marked unavailable
        workers = client.get("/api/workers").json()["workers"]
        plumber = next(w for w in workers if w["phone"] == "919550086641")
        assert plumber["is_available"] is False
        assert plumber["active_ticket_code"] == ticket_code

        # 2. Plumber replies "dn" via Meta WhatsApp webhook (10-digit or 91-prefixed)
        meta_worker_payload = {
            "entry": [
                {
                    "changes": [
                        {
                            "value": {
                                "messages": [
                                    {
                                        "from": "9550086641",
                                        "type": "text",
                                        "text": {"body": "dn"},
                                    }
                                ]
                            }
                        }
                    ]
                }
            ]
        }
        done_res = client.post("/api/whatsapp/webhook", json=meta_worker_payload)
        assert done_res.status_code == 200
        done_result = done_res.json()["results"][0]
        assert done_result["action"] == "resolved_by_worker"
        assert done_result["ticket_code"] == ticket_code
        assert done_result["resolved_at"] is not None

        # Verify DB updated to resolved with timestamp & plumber freed
        queue = client.get("/api/queue").json()["queue"]
        ticket = next(q for q in queue if q["ticket_code"] == ticket_code)
        assert ticket["status"] == "resolved"
        assert ticket["resolved_at"] is not None

        workers_after = client.get("/api/workers").json()["workers"]
        plumber_after = next(w for w in workers_after if w["phone"] == "919550086641")
        assert plumber_after["is_available"] is True
        assert plumber_after["active_ticket_code"] is None

        # Verify customer confirmation & department email log exist
        logs = client.get("/api/logs").json()
        assert any(e["ticket_code"] == ticket_code and e["recipient_email"] == "plumbing-facilities@woxsen.edu.in" for e in logs["emails"])
        assert any(
            w["ticket_code"] == ticket_code
            and w["direction"] == "outbound"
            and w["role"] == "customer"
            and "RESOLVED" in w["message_text"]
            for w in logs["whatsapp"]
        )


def test_relevancy_queue_sorts_critical_plumbing_above_minor_issue(tmp_path: Path) -> None:
    with _build_client(tmp_path) as client:
        client.post(
            "/api/simulate/customer",
            json={"phone": "919111111111", "message": "Minor slow noise in corridor"},
        )
        client.post(
            "/api/simulate/customer",
            json={"phone": "919222222222", "message": "Burst pipe water flood affecting 20 students urgent"},
        )
        queue = client.get("/api/queue").json()["queue"]
        assert len(queue) == 2
        assert queue[0]["relevancy_score"] > queue[1]["relevancy_score"]
        assert queue[0]["department_id"] == "facilities"
        assert queue[0]["priority"] == "critical"


def test_greetings_and_worker_hi_do_not_create_junk_tickets(tmp_path: Path) -> None:
    with _build_client(tmp_path) as client:
        w_res = client.post(
            "/api/whatsapp/webhook",
            json={
                "entry": [
                    {
                        "changes": [
                            {
                                "value": {
                                    "messages": [
                                        {"from": "9550086641", "type": "text", "text": {"body": "Hi"}}
                                    ]
                                }
                            }
                        ]
                    }
                ]
            },
        )
        assert w_res.status_code == 200
        assert w_res.json()["results"][0]["action"] == "worker_status_reply"

        c_res = client.post(
            "/api/simulate/customer",
            json={"phone": "919876543210", "message": "hello"},
        )
        assert c_res.status_code == 200
        assert c_res.json()["action"] == "customer_greeting_reply"

        queue = client.get("/api/queue").json()["queue"]
        assert len(queue) == 0
