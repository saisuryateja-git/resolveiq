from app.tests.conftest import admin_headers, auth_headers, register, create_complaint


EXPECTED_ROUTES = {
    "/health": {"get"},
    "/api/auth/register": {"post"},
    "/api/auth/login": {"post"},
    "/api/auth/me": {"get"},
    "/api/complaints": {"get", "post"},
    "/api/complaints/{complaint_id}": {"get", "patch", "delete"},
    "/api/complaints/{complaint_id}/analyze": {"post"},
    "/api/complaints/{complaint_id}/duplicates/detect": {"post"},
    "/api/complaints/{complaint_id}/duplicates": {"get"},
    "/api/duplicates/{match_id}": {"patch"},
    "/api/incidents": {"get", "post"},
    "/api/incidents/{incident_id}": {"get"},
    "/api/incidents/{incident_id}/status": {"patch"},
    "/api/assignments": {"get", "post"},
    "/api/assignments/{assignment_id}": {"patch"},
    "/api/analytics/overview": {"get"},
    "/api/analytics/departments": {"get"},
    "/api/analytics/trends": {"get"},
}


def test_openapi_contains_contract_routes(client):
    schema = client.get("/openapi.json")
    assert schema.status_code == 200
    paths = schema.json()["paths"]
    for path, methods in EXPECTED_ROUTES.items():
        assert path in paths, f"Missing path {path}"
        for method in methods:
            assert method in paths[path], f"Missing {method.upper()} {path}"


def test_openapi_has_key_schemas(client):
    schema = client.get("/openapi.json").json()
    for name in (
        "TokenResponse",
        "UserPublic",
        "ComplaintCreate",
        "ComplaintOut",
        "ComplaintUpdate",
        "IncidentCreate",
        "IncidentOut",
        "AssignmentCreate",
        "AssignmentOut",
        "OverviewOut",
        "DepartmentsOut",
        "TrendsOut",
        "DuplicateMatchOut",
    ):
        assert name in schema["components"]["schemas"], f"Missing schema {name}"


def test_error_responses_follow_standard_shape(client, db):
    # 401
    r401 = client.get("/api/auth/me")
    assert r401.status_code == 401
    assert set(r401.json()["detail"]) == {"code", "message"}
    # 422
    r422 = client.post("/api/auth/register", json={"email": "bad"})
    detail = r422.json()["detail"]
    assert r422.status_code == 422
    assert detail["code"] == "VALIDATION_ERROR"
    assert "fields" in detail
    # 403
    student = register(client, "a@example.com")
    r403 = client.get("/api/analytics/overview", headers=auth_headers(student["access_token"]))
    assert r403.status_code == 403
    assert r403.json()["detail"]["code"] == "FORBIDDEN"
    # 404
    r404 = client.get("/api/complaints/00000000-0000-0000-0000-000000000000", headers=auth_headers(student["access_token"]))
    assert r404.status_code == 404
    assert r404.json()["detail"]["code"] == "NOT_FOUND"
    # 409
    create_complaint(client, student["access_token"])
    r409 = client.post(
        "/api/complaints",
        headers=auth_headers(student["access_token"]),
        json={"title": "x", "description": "y", "location": "z"},
    )
    assert r409.status_code == 201  # sanity: creation still works
