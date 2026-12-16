import json
import os

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("JWT_SECRET", "test-secret-key-for-tests")
os.environ.setdefault("AI_ENGINE_URL", "http://ai.test")
os.environ.setdefault("AUTO_DISPATCH_ENABLED", "false")
os.environ.setdefault("META_ACCESS_TOKEN", "")
os.environ.setdefault("META_PHONE_NUMBER_ID", "")
os.environ.setdefault("META_DISPATCH_TO_PHONE", "")

import httpx  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.core.enums import Role  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.database.connection import get_db  # noqa: E402
from app.database.models import Base, User  # noqa: E402
from app.main import app  # noqa: E402
from app.services import ai_service  # noqa: E402

DEFAULT_ANALYSIS = {
    "category": "maintenance",
    "subcategory": "water_supply",
    "priority": "critical",
    "department": "facilities",
    "summary": "Water supply unavailable in Hostel Block B.",
    "affected_people": 20,
    "duration": "2 days",
    "recommended_actions": [
        "Inspect the water supply system",
        "Notify hostel administration",
    ],
    "confidence": 0.92,
    "reasoning": "Multiple students are affected by an essential service disruption.",
}

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(
    bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
)


class FakeAI:
    def __init__(self) -> None:
        self.analyze_payload = dict(DEFAULT_ANALYSIS)
        self.analyze_status_code = 200
        self.analyze_raw: bytes | None = None
        self.analyze_error: Exception | None = None
        self.analyze_calls: list[dict] = []
        self.duplicate_response: dict = {"matches": []}
        self.duplicate_status_code = 200
        self.duplicate_error: Exception | None = None
        self.duplicate_calls: list[dict] = []

    def handle(self, request: httpx.Request) -> httpx.Response:
        if request.url.path == "/analyze":
            self.analyze_calls.append(json.loads(request.content))
            if self.analyze_error is not None:
                raise self.analyze_error
            if self.analyze_raw is not None:
                return httpx.Response(
                    200,
                    content=self.analyze_raw,
                    headers={"content-type": "application/json"},
                )
            return httpx.Response(self.analyze_status_code, json=self.analyze_payload)
        if request.url.path == "/detect-duplicates":
            self.duplicate_calls.append(json.loads(request.content))
            if self.duplicate_error is not None:
                raise self.duplicate_error
            return httpx.Response(self.duplicate_status_code, json=self.duplicate_response)
        return httpx.Response(404, json={"detail": "not found"})


@pytest.fixture
def ai(monkeypatch) -> FakeAI:
    fake = FakeAI()
    monkeypatch.setattr(
        ai_service,
        "_make_client",
        lambda: httpx.Client(
            transport=httpx.MockTransport(fake.handle), base_url="http://ai.test"
        ),
    )
    return fake


@pytest.fixture
def db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db, ai):
    def _override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
    app.dependency_overrides.pop(get_db, None)


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register(client: TestClient, email: str = "student@example.com", name: str = "Student") -> dict:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": "password123", "full_name": name},
    )
    assert response.status_code == 201, response.text
    return response.json()


def make_admin(db, email: str = "admin@example.com", password: str = "adminpass123") -> User:
    user = User(
        email=email,
        full_name="Admin User",
        hashed_password=hash_password(password),
        role=Role.admin,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def admin_headers(client: TestClient, db) -> dict[str, str]:
    make_admin(db)
    response = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "adminpass123"},
    )
    assert response.status_code == 200, response.text
    return auth_headers(response.json()["access_token"])


def create_complaint(
    client: TestClient,
    token: str,
    title: str = "Water supply problem",
    description: str = "Water supply has stopped in Hostel Block B.",
    location: str = "Hostel Block B",
) -> dict:
    response = client.post(
        "/api/complaints",
        headers=auth_headers(token),
        json={"title": title, "description": description, "location": location},
    )
    assert response.status_code == 201, response.text
    return response.json()
