# ResolveIQ

AI-powered complaint and incident management platform. Students submit complaints in natural language. The AI engine suggests category, priority, department, and recommended actions. Administrators review, group complaints into incidents, assign responsibility, and resolve them. Analytics use live database records.

## Repository layout

```
resolveiq/
  backend/        FastAPI backend (Member 1)
  frontend/       React + Vite app (Member 2)
  ai-engine/      FastAPI AI service (Member 3)
  docs/
    API_CONTRACT.md
    DATABASE_SCHEMA.md
    INTEGRATION_GUIDE.md
    DEVELOPMENT_STATUS.md
  .env.example
  .gitignore
```

## Shared contract

Read `docs/API_CONTRACT.md` before building against the API. `docs/INTEGRATION_GUIDE.md` explains local setup and connections between modules.

## Backend quick start

```bash
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
createdb resolveiq
alembic upgrade head
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
pytest
```

See `backend/README.md` for details.
