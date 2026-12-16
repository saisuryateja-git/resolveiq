# ResolveIQ — AI-Powered Complaint & Incident Intelligence Platform

> **From scattered complaints to intelligent resolutions.**  
> Built by **Team VaniRead** · **Woxsen University**

[![AI Engine Tests](https://img.shields.io/badge/ai--engine-22%20pytest%20passed-10B981?style=flat-square)](#verified-test-results)
[![Backend Tests](https://img.shields.io/badge/backend-44%20pytest%20passed-10B981?style=flat-square)](#verified-test-results)
[![WhatsApp Bot Tests](https://img.shields.io/badge/whatsapp--bot-4%20pytest%20passed-10B981?style=flat-square)](#verified-test-results)
[![Frontend Build](https://img.shields.io/badge/frontend-React%2019%20%2B%20Vite%208%20Build%20OK-3B82F6?style=flat-square)](#verified-test-results)
[![License: MIT](https://img.shields.io/badge/License-MIT-06B6D4?style=flat-square)](LICENSE)

---

## Overview

Traditional institutional complaint handling relies on scattered emails, WhatsApp groups, and manual spreadsheets—causing slow triage, inconsistent prioritization, unnoticed duplicate reports, and zero status transparency for residents or students.

**ResolveIQ** is a modular, human-in-the-loop incident intelligence platform that turns natural-language complaints (via web portal or WhatsApp) into structured, prioritized, deduplicated, and auditable resolutions.

### Core Principle: Human-in-the-Loop AI
- **Backend owns authority:** Authentication (`JWT` + `bcrypt`), role-based access control, database state, business rules, and audit trails live in the FastAPI backend.
- **AI Engine advises safely:** All LLM classifications, semantic similarity scores, priority assessments, and next-action suggestions are schema-validated via **Pydantic** before persistence. Original complaints are always preserved—duplicates are flagged for administrator review, never auto-deleted.

---

## Architecture

```mermaid
flowchart LR
    Student["Student / Resident\n(Web Portal or WhatsApp)"]
    Plumber["Technician / Plumber\n(WhatsApp 'dn' Reply)"]
    Frontend["Frontend (React 19 + Vite + Tailwind)\nPort 3000 / 5173"]
    Backend["Core Backend (FastAPI + SQLAlchemy)\nPort 8000"]
    WhatsApp["WhatsApp Dispatch Bot\n(Meta Cloud API Webhook · Port 8002)"]
    AI["AI Engine (FastAPI + Gemini / Embeddings)\nPort 8001"]
    DB[("PostgreSQL / SQLite\nComplaints · Incidents · Audit Logs")]
    Mail["Department Directory Mailer\n(SMTP / Outbox Log)"]

    Student -->|HTTPS / REST| Frontend
    Frontend -->|JWT Bearer REST| Backend
    Backend -->|Validate & Persist| DB
    Backend <-->|POST /analyze & /detect-duplicates| AI

    Student -->|WhatsApp Message| WhatsApp
    WhatsApp <-->|Triage & Relevancy Sort| AI
    WhatsApp -->|Log Ticket & Update Status| DB
    WhatsApp -->|Department Alert Email| Mail
    WhatsApp -->|Available Technician Dispatch| Plumber
    Plumber -->|"Reply 'dn' on WhatsApp"| WhatsApp
```

---

## Key Capabilities

### 1. Core Web Platform (`frontend/` + `backend/`)
- **Dual Portals:** Dedicated Student Portal (natural-language submission, real-time complaint timeline, profile) and Administrator Portal (AI review panel, incident clustering, department assignments, status lifecycle, analytics).
- **Semantic Duplicate Intelligence:** Uses embedding cosine similarity + configurable threshold (`0.80`) to surface related reports (e.g., three students reporting the same Hostel Block B water outage) under one parent incident without erasing individual reports.
- **Smart Prioritization:** Classifies urgency across four levels (`low`, `medium`, `high`, `critical`) weighing severity, people affected, duration, health/safety risks, and operational disruption.
- **Database Integrity & Migrations:** SQLAlchemy ORM + Alembic schema migrations on PostgreSQL (`docker-compose.yml` included).

### 2. AI Intelligence Engine (`ai-engine/`)
- Stateless FastAPI microservice exposing `/analyze`, `/detect-duplicates`, and `/health`.
- Strict Pydantic enum normalization (`category`, `department`, `priority`), field length capping, action sanitization, and safe fallbacks (`ai_status="failed"` if upstream LLM is unavailable, never dropping a user's complaint).

### 3. Meta WhatsApp Cloud API Dispatch Automation (`whatsapp-bot/`)
- **Webhook Intake (`GET/POST /api/whatsapp/webhook`):** Connects directly to Meta Graph API (`v21.0`). Ignores casual greetings (`Hi`, `Hello`) cleanly without creating junk tickets.
- **AI Triage & Relevancy Queue:** Routes issues (e.g., water leakage → `facilities` / `plumbing`) and maintains a live relevancy-sorted queue (`GET /api/queue`).
- **Department Directory Email & Availability Routing:** Logs/sends mail to the department directory (e.g., `plumbing-facilities@woxsen.edu.in`), picks an available technician (`workers`), marks them busy, and sends a WhatsApp dispatch alert.
- **One-Word Plumber Closure (`"dn"`):** When the assigned technician replies `dn` (or `done`) on WhatsApp, the database records `status="resolved"` + UTC `resolved_at` timestamp, restores worker availability, and sends a WhatsApp confirmation back to the complainant.

---

## Repository Structure

```text
resolveiq/
├── ai-engine/          # Stateless FastAPI LLM classification & embedding duplicate detection (:8001)
├── backend/            # Auth, incidents, assignments, analytics API + Alembic migrations (:8000)
├── frontend/           # React 19 + TypeScript + Vite + Tailwind + Recharts web app (:3000)
├── whatsapp-bot/       # Meta WhatsApp Cloud API webhook, relevancy queue, mailer & dispatch UI (:8002)
├── docs/               # API contract, DB schema, integration guide, development status
├── .github/workflows/  # GitHub Actions CI running pytest (70 tests) & Vite build
├── docker-compose.yml  # Local PostgreSQL 16 database service
├── CONTRIBUTING.md     # Branch workflow, security hygiene, and test commands
├── LICENSE             # MIT License
└── .env.example        # Shared environment template across all modules
```

---

## Quickstart (Local Development)

### Prerequisites
- Python **3.11+**
- Node.js **20+**
- PostgreSQL **16** (optional for quick SQLite/mock testing — `docker compose up -d` starts PostgreSQL)

### 1. Clone & Start PostgreSQL (Optional)
```bash
git clone https://github.com/saisuryateja-git/resolveiq.git
cd resolveiq
docker compose up -d
```

### 2. Start AI Engine (`http://127.0.0.1:8001`)
```bash
cd ai-engine
pip install -r requirements.txt
cp .env.example .env   # Add GEMINI_API_KEY / LLM_API_KEY
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

### 3. Start Core Backend (`http://127.0.0.1:8000`)
```bash
cd backend
pip install -r requirements.txt
cp .env.example .env   # Configure DATABASE_URL & JWT_SECRET
alembic upgrade head
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### 4. Start WhatsApp Dispatch Bot (`http://127.0.0.1:8002` — or `:8000` standalone)
```bash
cd whatsapp-bot
pip install -r requirements.txt
cp .env.example .env   # Add META_ACCESS_TOKEN, META_PHONE_NUMBER_ID, META_VERIFY_TOKEN
uvicorn app.main:app --host 0.0.0.0 --port 8002
```

### 5. Start Frontend (`http://localhost:3000`)
```bash
cd frontend
npm install --legacy-peer-deps
cp .env.example .env   # Set VITE_API_BASE_URL=http://127.0.0.1:8000 (or leave blank for mock demo mode)
npm run dev
```

---

## Verified Test Results

All automated test suites and builds were executed on `main` and verified passing:

| Module | Check | Observed Result |
| :--- | :--- | :--- |
| **`ai-engine/`** | `pytest -v` | **22 passed** in `1.06s` |
| **`backend/`** | `pytest -v` | **44 passed** in `17.47s` |
| **`whatsapp-bot/`** | `pytest -v` | **4 passed** in `7.56s` |
| **`frontend/`** | `tsc --noEmit` & `vite build` | **0 TypeScript errors** · built in `863ms` (`3028 modules`) |

---

## Tech Stack

- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS v4, TanStack React Query, Recharts, Framer Motion, Zod
- **Backend & WhatsApp Service:** Python, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, PyJWT, bcrypt, HTTPX
- **Database:** PostgreSQL 16 (production / Docker) & SQLite (local/CI tests)
- **AI & Messaging:** Gemini (`gemini-3.5-flash-lite` / `gemini-embedding-001`), Meta WhatsApp Cloud API (`v21.0`)
- **Verification & CI:** Pytest (`70` total tests), TypeScript (`tsc`), GitHub Actions CI

---

## Documentation

- [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) — REST request/response & error format specifications
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) — Relational tables, enums, and status history design
- [`docs/INTEGRATION_GUIDE.md`](docs/INTEGRATION_GUIDE.md) — Cross-service setup between Frontend, Backend, and AI Engine
- [`docs/DEVELOPMENT_STATUS.md`](docs/DEVELOPMENT_STATUS.md) — Backend & AI Engine verification log
- [`whatsapp-bot/README.md`](whatsapp-bot/README.md) — Meta WhatsApp webhook & plumber dispatch workflow

---

## Future Scope (Planned Beyond Current MVP)

- Multilingual complaint intake and voice-note transcription on WhatsApp
- Predictive hotspot alerts across recurring infrastructure zones
- Automated SLA escalation workflows and institutional ERP/SSO integrations

---

## Team

- **Team VaniRead** — **Woxsen University**
- Repository: https://github.com/saisuryateja-git/resolveiq
