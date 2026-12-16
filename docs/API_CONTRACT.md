# ResolveIQ API Contract

Version: 1.0 (2026-12-16)
Owner: Member 1 (Backend)
Status: **Base contract defined. Needs confirmation from Member 2 (frontend) and Member 3 (AI engine).**

This document is the source of truth for HTTP interfaces between the frontend, the backend, and the AI engine.
All JSON field names use `snake_case`.

## 1. Conventions

- Backend base URL (local): `http://127.0.0.1:8000`
- API prefix: `/api`
- All request and response bodies are JSON (`Content-Type: application/json`).
- All IDs are UUID strings.
- All timestamps are ISO 8601 UTC strings, e.g. `2026-12-16T10:30:00Z`.
- All list endpoints return a paginated envelope:

```json
{ "items": [], "total": 0, "limit": 50, "offset": 0 }
```

- List pagination query parameters: `limit` (1..100, default 50), `offset` (>= 0, default 0).
- Enumerations are lowercase snake_case strings. The backend validates them and returns `422 VALIDATION_ERROR` for unknown values.

### Authentication

- Login and register return a JWT access token.
- The frontend sends it on protected endpoints as: `Authorization: Bearer <access_token>`.
- Token payload: `{ "sub": "<user_id>", "role": "student|admin", "iat": <unix>, "exp": <unix>, "type": "access" }`.
- Algorithm: HS256. Default expiry: 1440 minutes (24 hours). Token type is always `"bearer"`.
- Roles: `student`, `admin`. Role checks are enforced on the backend. Hiding UI elements is not security.
- Self-registration always creates a `student`. Admin accounts are created with a server script (not through the public API).

### Standard error response

Every error response (4xx and 5xx) uses this shape:

```json
{
  "detail": {
    "code": "VALIDATION_ERROR",
    "message": "The submitted complaint is invalid.",
    "fields": [
      { "field": "title", "message": "Field required" }
    ]
  }
}
```

`fields` is optional and appears for validation errors.

| HTTP | code | When |
|---|---|---|
| 400 | `BAD_REQUEST` | Malformed request |
| 401 | `NOT_AUTHENTICATED` | Missing or invalid bearer token |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password |
| 403 | `FORBIDDEN` | Authenticated user lacks permission |
| 404 | `NOT_FOUND` | Resource does not exist (or is hidden from the user) |
| 409 | `CONFLICT` | Duplicate email, complaint already in an incident, etc. |
| 409 | `INVALID_STATE_TRANSITION` | Status change is not allowed by the workflow |
| 409 | `INVALID_STATE` | Action is not allowed in the current state |
| 422 | `VALIDATION_ERROR` | Request body or query parameters are invalid |
| 503 | `AI_SERVICE_UNAVAILABLE` | AI engine is unreachable or returned an invalid response |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

Students must never see another student's private complaints. For resources they do not own, the backend returns `404 NOT_FOUND` on complaint detail routes and excludes them from lists.

### Shared enums

| Enum | Values |
|---|---|
| `role` | `student`, `admin` |
| `priority` | `low`, `medium`, `high`, `critical` |
| `category` | `maintenance`, `safety`, `cleanliness`, `academics`, `administration`, `hostel`, `infrastructure`, `welfare`, `other` |
| `department` | `facilities`, `hostel_administration`, `academic_office`, `security`, `administration`, `sanitation`, `it_support`, `other` |
| `complaint_status` | `submitted`, `under_review`, `in_incident`, `resolved`, `rejected`, `closed` |
| `ai_status` | `pending`, `completed`, `failed` |
| `incident_status` | `open`, `in_progress`, `resolved`, `closed` |
| `assignment_status` | `assigned`, `in_progress`, `completed`, `cancelled` |
| `duplicate_match_status` | `pending`, `confirmed`, `dismissed` |

`subcategory` is a free-form lowercase snake_case string (e.g. `water_supply`), max 64 characters.

### Status transitions

Complaint (`PATCH /api/complaints/{id}` by admin only):
- `submitted` -> `under_review`, `rejected`
- `under_review` -> `rejected`

Moving a complaint to `in_incident`, `resolved`, or `closed` happens only through the incident workflow.

Incident (`PATCH /api/incidents/{id}/status` by admin only):
- `open` -> `in_progress`, `resolved`, `closed`
- `in_progress` -> `resolved`, `open`, `closed`
- `resolved` -> `closed`, `in_progress`
- `closed` -> none (final)

When an incident changes status, all linked complaints follow:
- incident `in_progress` or `open` -> complaint `in_incident`
- incident `resolved` -> complaint `resolved`
- incident `closed` -> complaint `closed`

Assignment (`PATCH /api/assignments/{id}` by admin only):
- `assigned` -> `in_progress`, `completed`, `cancelled`
- `in_progress` -> `completed`, `cancelled`
- `completed` -> none
- `cancelled` -> none

## 2. Health

### GET `/health`
- Auth: none.
- Response `200`: `{ "status": "ok" }`

## 3. Authentication

### POST `/api/auth/register`
- Auth: none.
- Request:
```json
{ "email": "student@example.com", "password": "secret123", "full_name": "Asha Rao" }
```
- Validation: valid email (lowercased); password 8..72 characters; full_name 1..120 characters.
- `201` response (same as login):
```json
{
  "access_token": "<jwt>",
  "token_type": "bearer",
  "expires_in": 86400,
  "user": {
    "id": "<uuid>",
    "email": "student@example.com",
    "full_name": "Asha Rao",
    "role": "student",
    "is_active": true,
    "created_at": "2026-12-16T10:30:00Z"
  }
}
```
- Errors: `422 VALIDATION_ERROR`; `409 CONFLICT` if the email already exists.
- Database: inserts one `users` row with role `student`.
- Module: `app/api/routes/auth.py`, `app/services` (auth logic in route + `app/core/security.py`).

### POST `/api/auth/login`
- Auth: none.
- Request: `{ "email": "student@example.com", "password": "secret123" }`
- `200` response: same token envelope as register.
- Errors: `422 VALIDATION_ERROR`; `401 INVALID_CREDENTIALS` (same response for wrong email or wrong password).

### GET `/api/auth/me`
- Auth: bearer token (student or admin).
- `200` response: user object (same shape as `user` above).
- Errors: `401 NOT_AUTHENTICATED`.

## 4. Complaints

### Complaint object
```json
{
  "id": "<uuid>",
  "title": "Water supply problem",
  "description": "Water supply has stopped in Hostel Block B.",
  "location": "Hostel Block B",
  "status": "submitted",
  "ai_status": "completed",
  "submitted_by_id": "<uuid>",
  "incident_id": null,
  "created_at": "2026-12-16T10:30:00Z",
  "updated_at": "2026-12-16T10:30:00Z",
  "analysis": {
    "id": "<uuid>",
    "category": "maintenance",
    "subcategory": "water_supply",
    "priority": "critical",
    "department": "facilities",
    "summary": "Water supply unavailable in Hostel Block B.",
    "affected_people": 20,
    "duration": "2 days",
    "recommended_actions": ["Inspect the water supply system", "Notify hostel administration"],
    "confidence": 0.92,
    "reasoning": "Multiple students are affected by an essential service disruption.",
    "created_at": "2026-12-16T10:30:01Z"
  }
}
```
`analysis` is `null` when `ai_status` is `pending` or `failed`.
Category, priority, and department of a complaint come from `analysis` only. They are not stored on the complaint row.

### POST `/api/complaints`
- Auth: student or admin.
- Request:
```json
{
  "title": "Water supply problem",
  "description": "Water supply has stopped in Hostel Block B.",
  "location": "Hostel Block B"
}
```
- Validation: title 1..150, description 1..5000, location 1..200. Extra fields are ignored.
- Behavior: stores the complaint with `status="submitted"` and `ai_status="pending"`. Then the backend calls the AI engine (`POST {AI_ENGINE_URL}/analyze`) with a short timeout.
  - Success: validates the AI response, stores one `ai_analyses` row, sets `ai_status="completed"`.
  - Failure (timeout, connection error, HTTP error, invalid JSON, invalid schema): logs the error safely, sets `ai_status="failed"`, keeps `analysis=null`, and **still returns 201**. The complaint is not lost.
  - The AI response never sets ownership, never assigns staff, and never changes the complaint status.
- `201` response: complaint object.
- Module: `app/api/routes/complaints.py`, `app/services/complaint_service.py`, `app/services/ai_service.py`.

### GET `/api/complaints`
- Auth: student or admin.
- Access: student sees only own complaints; admin sees all.
- Query: `status`, `ai_status`, `priority`, `department`, `incident_id`, `limit`, `offset`.
  - `priority` and `department` filter on the stored AI analysis.
- `200` response: paginated envelope of complaint objects, newest first.

### GET `/api/complaints/{complaint_id}`
- Auth: student or admin.
- Access: owner or admin. Otherwise `404 NOT_FOUND`.
- `200` response: complaint object.

### PATCH `/api/complaints/{complaint_id}`
- Auth: student or admin.
- Request (all fields optional, at least one required): `{ "title"?, "description"?, "location"?, "status"? }`
- Rules:
  - Student: owner only; can edit `title`, `description`, `location` only while `status` is `submitted` or `under_review`. Cannot set `status`.
  - Admin: can edit fields and set `status` using the allowed complaint transitions above.
  - Editing text does not re-run AI analysis automatically. Use `POST /api/complaints/{id}/analyze` to refresh it.
- `200` response: updated complaint object.
- Errors: `403 FORBIDDEN`, `404 NOT_FOUND`, `409 INVALID_STATE`, `409 INVALID_STATE_TRANSITION`, `422 VALIDATION_ERROR`.
- Database: updates `complaints`; status changes add a `status_history` row.

### DELETE `/api/complaints/{complaint_id}`
- Auth: student or admin.
- Rules:
  - Student: owner only, and only when `status` is `submitted` or `rejected`.
  - Admin: allowed when the complaint is not linked to an incident.
  - Linked complaints are preserved and cannot be deleted. Use `rejected` status instead.
- `204` response: empty body.
- Database: deletes the complaint; its `ai_analyses`, `status_history`, and `duplicate_matches` rows cascade.

### POST `/api/complaints/{complaint_id}/analyze` (retry / refresh analysis)
- Auth: owner or admin.
- Behavior: calls the AI engine again. On success, replaces the stored analysis and sets `ai_status="completed"`.
- `200` response: updated complaint object.
- Errors: `403 FORBIDDEN`, `404 NOT_FOUND`, `503 AI_SERVICE_UNAVAILABLE` (complaint keeps `ai_status="failed"`).

## 5. Duplicate detection

### POST `/api/complaints/{complaint_id}/duplicates/detect`
- Auth: owner or admin.
- Behavior: backend sends the complaint and a list of other complaints (excluding `rejected`/`closed`, max 200) to `POST {AI_ENGINE_URL}/detect-duplicates`. Validated matches are stored as `duplicate_matches` with `status="pending"`. Existing pending matches for this complaint are replaced. Complaints are never deleted or merged.
- `200` response: `{ "matches": [ { "id", "complaint_id", "duplicate_of_id", "similarity", "status", "reviewed_by_id", "reviewed_at", "created_at", "duplicate_of": { "id", "title", "status", "submitted_by_id", "created_at" } } ] }`
- Errors: `403 FORBIDDEN`, `404 NOT_FOUND`, `503 AI_SERVICE_UNAVAILABLE`.

### GET `/api/complaints/{complaint_id}/duplicates`
- Auth: owner or admin.
- `200` response: `{ "matches": [...] }` for this complaint, highest similarity first.

### PATCH `/api/duplicates/{match_id}`
- Auth: admin.
- Request: `{ "status": "confirmed" | "dismissed" }`
- Behavior: records the admin decision and sets `reviewed_by_id` and `reviewed_at`. Confirming does **not** delete or merge complaints. The admin links complaints through `POST /api/incidents`.
- `200` response: match object (same shape as above).

## 6. Incidents

### Incident object
```json
{
  "id": "<uuid>",
  "title": "Hostel Block B water outage",
  "description": "No water supply for two days.",
  "category": "maintenance",
  "priority": "critical",
  "department": "facilities",
  "status": "open",
  "created_by_id": "<admin uuid>",
  "approved_by_id": "<admin uuid>",
  "resolved_at": null,
  "created_at": "2026-12-16T10:30:00Z",
  "updated_at": "2026-12-16T10:30:00Z",
  "complaints": [ /* complaint objects */ ]
}
```

### GET `/api/incidents`
- Auth: student or admin.
- Access: admin sees all incidents; a student sees only incidents linked to their own complaints, and only their own complaints inside `complaints`.
- Query: `status`, `department`, `priority`, `limit`, `offset`.
- `200` response: paginated envelope, newest first.

### GET `/api/incidents/{incident_id}`
- Auth: student or admin.
- Access: admin, or student with at least one linked own complaint. Otherwise `404 NOT_FOUND`.

### POST `/api/incidents`
- Auth: admin.
- Request:
```json
{
  "title": "Hostel Block B water outage",
  "description": "No water supply for two days.",
  "category": "maintenance",
  "priority": "critical",
  "department": "facilities",
  "complaint_ids": ["<uuid>", "<uuid>"]
}
```
- Validation: title 1..150, description 1..5000, `priority` and `department` required, `category` optional (defaults to `other`), `complaint_ids` 1..100 unique UUIDs.
- Rules: every complaint must exist; must not already be linked to an incident (`409 CONFLICT`); status must be `submitted` or `under_review` (`409 INVALID_STATE`).
- Behavior: creates the incident with `status="open"`, `approved_by_id=current admin`; links each complaint (`incident_id`, `status="in_incident"`); adds `status_history` rows for the incident and each complaint. Original complaint content and reporters are preserved.
- `201` response: incident object.
- Module: `app/api/routes/incidents.py`, `app/services/incident_service.py`.

### PATCH `/api/incidents/{incident_id}/status`
- Auth: admin.
- Request: `{ "status": "in_progress", "note": "Team dispatched" }` (`note` optional, max 500).
- Rules: transition must be allowed (see Status transitions). Linked complaints follow the incident status.
- `200` response: updated incident object.
- Errors: `404 NOT_FOUND`, `409 INVALID_STATE_TRANSITION`, `422 VALIDATION_ERROR`.
- Database: updates `incidents` (`resolved_at` set when moving to `resolved`), updates linked `complaints.status`, adds `status_history` rows for the incident and each changed complaint.

## 7. Assignments

### Assignment object
```json
{
  "id": "<uuid>",
  "incident_id": "<uuid>",
  "assignee_name": "Ravi Kumar",
  "assignee_contact": "ravi@example.com",
  "assigned_to_user_id": null,
  "department": "facilities",
  "notes": "Check the pump room first.",
  "status": "assigned",
  "assigned_by_id": "<admin uuid>",
  "completed_at": null,
  "created_at": "2026-12-16T10:30:00Z",
  "updated_at": "2026-12-16T10:30:00Z"
}
```

### POST `/api/assignments`
- Auth: admin.
- Request: `{ "incident_id": "<uuid>", "assignee_name": "Ravi Kumar", "assignee_contact"?, "assigned_to_user_id"?, "department"?, "notes"? }`
- Validation: `assignee_name` 1..120; `notes` max 1000; `department` optional (defaults to the incident department); `assigned_to_user_id` optional and must be an active user.
- Rules: incident must exist and must not be `closed` (`409 INVALID_STATE`).
- Behavior: creates assignment with `status="assigned"`. If the incident is `open`, the incident moves to `in_progress` (history rows added).
- `201` response: assignment object.

### GET `/api/assignments`
- Auth: student or admin.
- Access: admin sees all; a student sees assignments for incidents linked to their own complaints.
- Query: `incident_id`, `status`, `limit`, `offset`.
- `200` response: paginated envelope, newest first.

### PATCH `/api/assignments/{assignment_id}`
- Auth: admin.
- Request (all optional, at least one): `{ "status"?, "assignee_name"?, "assignee_contact"?, "assigned_to_user_id"?, "department"?, "notes"? }`
- Rules: status transition must be allowed; `completed_at` is set when status becomes `completed`; `assigned_to_user_id` must be an active user.
- `200` response: updated assignment object.
- Errors: `404 NOT_FOUND`, `409 INVALID_STATE_TRANSITION`, `422 VALIDATION_ERROR`.
- Note: moving an assignment to `completed` does not automatically resolve the incident. The admin updates incident status explicitly.

## 8. Analytics (admin only)

All values come from live database queries. No fabricated data.

### GET `/api/analytics/overview`
- Auth: admin.
- `200` response:
```json
{
  "total_complaints": 12,
  "complaints_by_status": { "submitted": 4, "under_review": 2, "in_incident": 3, "resolved": 2, "rejected": 1, "closed": 0 },
  "complaints_by_priority": { "low": 1, "medium": 3, "high": 4, "critical": 4 },
  "complaints_by_department": { "facilities": 5, "security": 2 },
  "ai_analysis": { "pending": 1, "completed": 10, "failed": 1 },
  "total_incidents": 3,
  "incidents_by_status": { "open": 1, "in_progress": 1, "resolved": 1, "closed": 0 },
  "total_assignments": 4,
  "assignments_by_status": { "assigned": 1, "in_progress": 2, "completed": 1, "cancelled": 0 },
  "resolved_incidents": 1,
  "resolution_rate": 0.3333,
  "average_resolution_hours": 5.5
}
```
- `complaints_by_status`, `complaints_by_priority`, `incidents_by_status`, `assignments_by_status`, and `ai_analysis` always include every enum key (zero when absent).
- `complaints_by_priority` and `complaints_by_department` count complaints that have a completed analysis; they include only keys that appear.
- `resolved_incidents` = incidents with status `resolved` or `closed`.
- `resolution_rate` = `resolved_incidents / total_incidents`, rounded to 4 decimals (`0` when there are no incidents).
- `average_resolution_hours` = average of (`resolved_at - created_at`) over incidents with `resolved_at` set, rounded to 2 decimals (`null` when none).

### GET `/api/analytics/departments`
- Auth: admin.
- `200` response:
```json
{
  "departments": [
    { "department": "facilities", "complaints": 5, "incidents": 2, "open_incidents": 1, "resolved_incidents": 1, "assignments": 3 }
  ]
}
```
- `complaints` counts complaints whose analysis has this department.
- `open_incidents` = incidents with status `open` or `in_progress`.
- `resolved_incidents` = incidents with status `resolved` or `closed`.
- Only departments with at least one complaint, incident, or assignment are listed; sorted by name.

### GET `/api/analytics/trends`
- Auth: admin.
- Query: `days` (1..365, default 30).
- `200` response:
```json
{
  "days": 30,
  "from_date": "2026-11-17",
  "to_date": "2026-12-16",
  "series": [
    { "date": "2026-11-17", "complaints": 0, "incidents": 0, "resolved_incidents": 0 }
  ]
}
```
- One entry per UTC day from `from_date` to `to_date` inclusive, oldest first. Days with no records are `0`.

## 9. AI Engine Contract (owned by Member 3, consumed by backend)

Base URL: `AI_ENGINE_URL` (default `http://127.0.0.1:8001`).

### POST `/analyze`
Request:
```json
{ "title": "Water supply problem", "description": "Water supply has stopped in Hostel Block B.", "location": "Hostel Block B" }
```
Response:
```json
{
  "category": "maintenance",
  "subcategory": "water_supply",
  "priority": "critical",
  "department": "facilities",
  "summary": "Water supply unavailable in Hostel Block B.",
  "affected_people": 20,
  "duration": "2 days",
  "recommended_actions": ["Inspect the water supply system", "Notify hostel administration"],
  "confidence": 0.92,
  "reasoning": "Multiple students are affected by an essential service disruption."
}
```
Validation rules on backend:
- `category`, `priority`, `department` must be in the shared enums.
- `subcategory`: string, 1..64 chars.
- `summary`: 1..1000 chars. `reasoning`: optional string (default `""`).
- `affected_people`: optional non-negative integer or null.
- `duration`: optional string (<= 64 chars) or null.
- `recommended_actions`: list of strings (default `[]`).
- `confidence`: number 0..1.
- Unknown extra fields are ignored.

### POST `/detect-duplicates`
Request (proposed):
```json
{
  "complaint": { "id": "<uuid>", "title": "...", "description": "...", "location": "..." },
  "existing_complaints": [
    { "id": "<uuid>", "title": "...", "description": "...", "location": "..." }
  ]
}
```
Response (proposed):
```json
{
  "matches": [
    { "complaint_id": "<existing uuid>", "similarity": 0.87 }
  ]
}
```
Validation rules on backend:
- `matches` is a list; `similarity` is a number 0..1.
- Matches with `complaint_id` not in the sent `existing_complaints`, or equal to the submitted complaint, are dropped.
- Matches below 0.5 are dropped (documented threshold in `app/services/ai_service.py`).

Both AI endpoints are still **proposed** until Member 3 confirms them.
