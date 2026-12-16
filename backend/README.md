# ResolveIQ Backend

FastAPI backend for ResolveIQ. Owned by Member 1. Read `docs/API_CONTRACT.md` and `docs/DATABASE_SCHEMA.md` before changing anything here.

## Stack

Python 3.12, FastAPI, PostgreSQL, SQLAlchemy 2.0, Pydantic v2, Alembic, HTTPX, Pytest.

## Structure

```
backend/
  app/
    main.py                FastAPI app, CORS, error handlers
    core/
      config.py            Settings from environment / .env
      enums.py             Shared enums and status transitions
      errors.py            AppError and standard error codes
      security.py          bcrypt hashing, JWT create/decode
    database/
      connection.py        SQLAlchemy engine and session factory
      models.py            ORM models
    schemas/               Pydantic request/response schemas
    api/
      deps.py              Auth and role dependencies
      routes/              auth, complaints, duplicates, incidents, assignments, analytics
    services/              Business logic and AI integration
    scripts/create_admin.py
    tests/                 Pytest suite (SQLite + mocked AI HTTP)
  alembic/                 Database migrations
  alembic.ini
  requirements.txt
  .env.example
```

## Setup

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env      # set DATABASE_URL and a strong JWT_SECRET
createdb resolveiq
alembic upgrade head
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Create an admin user (self-registration only creates students):

```bash
python -m app.scripts.create_admin --email admin@resolveiq.com --password "change-me-now" --name "Admin User"
```

Open `http://127.0.0.1:8000/docs` for Swagger UI.

## Tests

```bash
cd backend
pytest
```

Tests use an in-memory SQLite database and mock AI responses with `httpx.MockTransport`. No PostgreSQL or live LLM API is needed for ordinary tests.

## Key behavior

- Authentication uses JWT bearer tokens (HS256). Passwords are hashed with bcrypt.
- Registration always creates a `student`. Admin accounts are created with the script above.
- Submitting a complaint always returns `201`. If the AI engine fails, the complaint is stored with `ai_status="failed"` and can be retried with `POST /api/complaints/{id}/analyze`.
- AI responses are validated with Pydantic and shared enums before storage. AI output never changes ownership, assignment, incident approval, or complaint status.
- Errors always use `{"detail": {"code": "...", "message": "...", "fields"?: [...]}}`.
- All analytics values come from database queries.
- Duplicate detection only stores suggestions for admin review. It never deletes or merges complaints.
