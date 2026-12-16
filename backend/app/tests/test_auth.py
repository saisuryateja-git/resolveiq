from app.tests.conftest import admin_headers, auth_headers, register


def test_register_login_and_me(client):
    body = register(client, "student@example.com", "Asha Rao")
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["expires_in"] > 0
    assert body["user"]["email"] == "student@example.com"
    assert body["user"]["role"] == "student"
    assert "hashed_password" not in body["user"]

    login = client.post(
        "/api/auth/login",
        json={"email": "STUDENT@example.com", "password": "password123"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]

    me = client.get("/api/auth/me", headers=auth_headers(token))
    assert me.status_code == 200
    assert me.json()["email"] == "student@example.com"


def test_register_cannot_self_assign_admin_role(client):
    response = client.post(
        "/api/auth/register",
        json={
            "email": "sneaky@example.com",
            "password": "password123",
            "full_name": "Sneaky User",
            "role": "admin",
        },
    )
    assert response.status_code == 201
    assert response.json()["user"]["role"] == "student"


def test_register_duplicate_email_returns_conflict(client):
    register(client, "dup@example.com")
    response = client.post(
        "/api/auth/register",
        json={
            "email": "dup@example.com",
            "password": "password123",
            "full_name": "Second User",
        },
    )
    assert response.status_code == 409
    detail = response.json()["detail"]
    assert detail["code"] == "CONFLICT"
    assert isinstance(detail["message"], str)


def test_register_validation_error_shape(client):
    response = client.post(
        "/api/auth/register",
        json={"email": "not-an-email", "password": "short", "full_name": ""},
    )
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert detail["code"] == "VALIDATION_ERROR"
    assert detail["message"]
    fields = {item["field"] for item in detail["fields"]}
    assert {"email", "password", "full_name"}.issubset(fields)


def test_login_wrong_password_returns_invalid_credentials(client):
    register(client, "student@example.com")
    response = client.post(
        "/api/auth/login",
        json={"email": "student@example.com", "password": "wrong-password"},
    )
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "INVALID_CREDENTIALS"


def test_me_requires_token(client):
    response = client.get("/api/auth/me")
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "NOT_AUTHENTICATED"

    bad = client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-token"})
    assert bad.status_code == 401
    assert bad.json()["detail"]["code"] == "NOT_AUTHENTICATED"


def test_admin_login_returns_admin_role(client, db):
    headers = admin_headers(client, db)
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["role"] == "admin"
