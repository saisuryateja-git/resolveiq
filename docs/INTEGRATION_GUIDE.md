# ResolveIQ Integration Guide

Version: 1.0 (2026-12-16)
Audience: Member 1 (backend), Member 2 (frontend), Member 3 (AI engine)

This guide explains how the three modules connect and how to run the system locally.

## Repository layout

```
resolveiq/
  frontend/        Member 2 only
  backend/         Member 1 only
  ai-engine/       Member 3 only
  docs/            shared contracts (update with agreement)
  README.md
  .gitignore
  .env.example
```

Branches: `feature/frontend`, `feature/backend`, `feature/ai-engine` -> Pull Request -> `develop` -> `main`.

## Ports and URLs

| Service | Local URL |
|---|---|
| Frontend (Vite) | `http://localhost:5173` |
| Backend (FastAPI) | `http://127.0.0.1:8000` |
| AI engine (FastAPI) | `http://127.0.0.1:8001` |
| PostgreSQL | `localhost:5432` |

Backend API docs (Swagger UI): `http://127.0.0.1:8000/docs`.

## Frontend -> Backend

- Base URL comes from `VITE_API_BASE_URL` (example: `http://127.0.0.1:8000`).
- Auth endpoints are under `/api/auth/*`; send `Authorization: Bearer <token>` for all other endpoints.
- Store `access_token` from the register/login response.
- Read errors from `detail.code` and `detail.message`. Never parse raw exception text.
- On `401 NOT_AUTHENTICATED`, clear the stored token and send the user to login.
- List endpoints return `{ items, total, limit, offset }`.
- Complaint `analysis` can be `null`: show "Analysis pending" or "Analysis failed" from `ai_status`, and offer a retry for the owner (`POST /api/complaints/{id}/analyze`).
- Role-based UI: students see complaints/incidents/assignments scoped to them; admins see the review and analytics screens. The backend still enforces access.
- CORS origins are configured with `CORS_ORIGINS` in `backend/.env` (default includes `http://localhost:5173` and `http://127.0.0.1:5173`).

## Backend -> AI engine

Configuration in `backend/.env`:
- `AI_ENGINE_URL` (default `http://127.0.0.1:8001`)
- `AI_CONNECT_TIMEOUT` (seconds, default 5)
- `AI_READ_TIMEOUT` (seconds, default 20)

Calls are made with HTTPX from `app/services/ai_service.py`:
- `POST {AI_ENGINE_URL}/analyze` on complaint creation and analysis retry.
- `POST {AI_ENGINE_URL}/detect-duplicates` on duplicate detection requests.

Failure handling:
- Connection errors, timeouts, non-2xx responses, invalid JSON, and schema errors are caught and logged without secrets.
- Complaint creation still succeeds (`201`, `ai_status="failed"`).
- The client receives `503 AI_SERVICE_UNAVAILABLE` only for explicit AI actions (analysis retry, duplicate detection).
- The backend validates every AI field with Pydantic and shared enums before storing it.
- The AI engine never changes ownership, assignment, incident approval, or complaint status.

## AI engine -> Backend

Member 3 implements the two endpoints in `docs/API_CONTRACT.md` section 9. The backend sends:
- `/analyze`: `{ title, description, location }`
- `/detect-duplicates`: `{ complaint, existing_complaints }` (each item has `id`, `title`, `description`, `location`)

The AI engine must return HTTP 200 with JSON matching the contract. The AI engine does not call the backend.

## Local setup (backend)

```bash
cd backend
/opt/homebrew/bin/python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # edit secrets and DATABASE_URL
createdb resolveiq          # or use an existing PostgreSQL database
alembic upgrade head
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Create an admin account (registration only creates students):

```bash
python -m app.scripts.create_admin --email admin@resolveiq.com --password "change-me-now" --name "Admin User"
```

Run backend tests (uses an isolated SQLite database and mocked AI responses; no live LLM needed):

```bash
cd backend
pytest
```

## Mock AI engine for integration work

While Member 3 is still building `ai-engine/`, run the backend with a simple stub server on port 8001 that implements `/analyze` and `/detect-duplicates` according to the contract. The backend tests (`backend/app/tests/test_ai_integration.py`) contain example response payloads.

## Changing the contract

1. Identify the breaking change and who it affects.
2. Update `docs/API_CONTRACT.md` (and schema docs if needed) first.
3. Tell the other members which fields or routes changed.
4. Keep backward compatibility where practical (add optional fields, keep old routes).

## Open integration questions for teammates

- **Member 3:** Confirm the category, department, and subcategory values the AI engine returns. The backend currently accepts the enums in `docs/API_CONTRACT.md` and rejects unknown values as analysis failures.
- **Member 3:** Confirm the `/detect-duplicates` request/response schema and similarity threshold (currently 0.5).
- **Member 2:** Confirm login/register response shape (`access_token`, `token_type`, `expires_in`, `user`) and paginated list envelope (`items`, `total`, `limit`, `offset`).
- **Member 2:** Confirm error handling uses `detail.code` and `detail.message`.
