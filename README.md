# ResolveIQ — AI-Powered Complaint & Incident Intelligence Platform

> **From scattered complaints to guardrailed, auditable resolutions.**  
> Built by **Team ResolveIQ** (Sai Surya Teja · Tutika Sandeep · Hrushikesh Reddy) · **Woxsen University**

[![AI Engine Tests](https://img.shields.io/badge/ai--engine-22%20pytest%20passed-10B981?style=flat-square)](#verified-test-results)
[![Backend Tests](https://img.shields.io/badge/backend-47%20pytest%20passed-10B981?style=flat-square)](#verified-test-results)
[![WhatsApp Bot Tests](https://img.shields.io/badge/whatsapp--bot-4%20pytest%20passed-10B981?style=flat-square)](#verified-test-results)
[![Frontend Build](https://img.shields.io/badge/frontend-React%2019%20%2B%20Vite%208%20Build%20OK-3B82F6?style=flat-square)](#verified-test-results)
[![Tier B Gemini](https://img.shields.io/badge/Tier%20B%20Gemini-15%2F15%20Valid%20%7C%206%2F6%20Dup%20Acc-6366F1?style=flat-square)](#tier-b-live-gemini-benchmark)
[![License: MIT](https://img.shields.io/badge/License-MIT-06B6D4?style=flat-square)](LICENSE)

---

## Overview

Traditional campus and hostel complaint handling relies on scattered emails, WhatsApp groups, and manual spreadsheets—causing slow triage, inconsistent prioritization, unnoticed duplicate reports, and zero status transparency for residents.

**ResolveIQ** is a modular, **guardrailed human-in-the-loop** incident intelligence platform that turns natural-language complaints (via web portal or WhatsApp) into structured, prioritized, deduplicated, and auditable resolutions.

### Core Principle: Guardrailed Autonomy (Human-in-the-Loop AI)
- **Backend owns authority:** Authentication (`JWT` + `bcrypt`), role-based access control (`student` / `admin`), database state, status history audit trails, and Meta WhatsApp dispatch live in the FastAPI backend.
- **AI Engine advises with strict schema contracts:** All LLM classifications (`9` categories, `8` departments, `4` priorities), confidence scores, and semantic duplicate similarities are schema-validated via **Pydantic v2** before persistence.
- **Confidence-gated auto-dispatch + Admin Override:** When `AUTO_DISPATCH_ENABLED=true` and the AI Engine marks a high-confidence report `auto_dispatch_eligible` (`triage_mode="auto_assign_with_override"`), the backend automatically creates an operational `Incident` + `Assignment`, transitions the complaint to `in_incident`, and fires a failure-safe Meta WhatsApp notification—while preserving full administrator override (`PATCH /api/incidents/{id}/status`, `PATCH /api/assignments/{id}`). Ambiguous or low-confidence inputs route to `human_review_required`.
- **No complaint is ever dropped or erased:** If the upstream LLM fails or times out, the complaint is still persisted with `ai_status="failed"` and can be retried via `POST /api/complaints/{id}/analyze`. Duplicate candidates are surfaced for explicit Admin confirmation (`Confirm` / `Dismiss`), never auto-deleted.

---

## Architecture

```mermaid
flowchart LR
    Student["Student / Resident\n(Web Portal or WhatsApp)"]
    Admin["Campus Administrator\n(Operations Console)"]
    Plumber["Technician / Staff\n(WhatsApp 'dn' Reply)"]
    Frontend["Frontend (React 19 + Vite + Tailwind)\nPort 5173"]
    Backend["Core Backend (FastAPI + SQLAlchemy)\nPort 8000"]
    AI["AI Engine (FastAPI + Gemini / Embeddings)\nPort 8001"]
    WhatsApp["WhatsApp Dispatch Bot\n(Meta Cloud API Webhook · Port 8002)"]
    Meta["Meta WhatsApp Cloud API\n(Graph v21.0)"]
    DB[("SQLite (Dev) / PostgreSQL 16 (Prod)\nComplaints · Incidents · Audit Logs")]

    Student -->|HTTPS / REST| Frontend
    Admin -->|HTTPS / REST| Frontend
    Frontend -->|JWT Bearer REST| Backend
    Backend -->|Validate & Persist| DB
    Backend <-->|"POST /analyze & /detect-duplicates"| AI
    Backend -->|Guardrailed Dispatch Alert| Meta

    Student -->|WhatsApp Message| WhatsApp
    WhatsApp <-->|Triage & Relevancy Sort| AI
    WhatsApp -->|Log Ticket & Update Status| DB
    WhatsApp -->|Dispatch Alert| Plumber
    Plumber -->|"Reply 'dn' on WhatsApp"| WhatsApp
```

---

## Key Capabilities

### 1. Core Web Platform (`frontend/` + `backend/`)
- **Dual Portals:**
  - **Student Portal:** Natural-language complaint submission, live AI triage breakdown, `Auto-Assigned (Override)` vs `Human Review Required` guardrail badge, real-time lifecycle timeline, and profile view.
  - **Administrator Operations Console:** Complaint triage & retry controls (`POST /api/complaints/{id}/analyze`), **Semantic Duplicate Detection** (`Detect Duplicates`, `Confirm` / `Dismiss`), incident escalation, technician assignments, status lifecycle management, and live database-backed analytics.
- **Zero-Config Local Dev + Production Postgres:** Automatically configures SQLite (`check_same_thread=False` + startup `Base.metadata.create_all`) when `DATABASE_URL` starts with `sqlite`, while preserving full PostgreSQL 16 + Alembic migrations (`docker-compose.yml`).
- **Demo Accounts (seeded in `backend/resolveiq_dev.db` for local dev):**
  - Student: `student@resolveiq.com` / `Student@1234`
  - Admin: `admin@resolveiq.com` / `Admin@1234`

### 2. AI Intelligence Engine (`ai-engine/`)
- Stateless FastAPI microservice exposing `POST /analyze`, `POST /detect-duplicates`, and `GET /health`.
- Powered by Gemini (`gemini-3.5-flash-lite` for structured triage + `gemini-embedding-001` for cosine duplicate detection at threshold `0.80`).
- Strict enum normalization (`9` categories, `8` departments, `4` priorities), 64-character field capping, action sanitization, 9s timeout budget, and selective transient retry (`503`/`429`).

### 3. Meta WhatsApp Cloud API Integration (`backend/` & `whatsapp-bot/`)
- **Backend Dispatch Notifications (`backend/app/services/whatsapp_service.py`):** Failure-safe Meta Graph API `v21.0` text notifications triggered on guardrailed auto-dispatch and manual assignments (never logs tokens or blocks ticket creation if Meta is unconfigured/offline).
- **Standalone WhatsApp Bot (`whatsapp-bot/`):** Webhook intake (`GET/POST /api/whatsapp/webhook`), greeting filter, relevancy-sorted queue (`GET /api/queue`), department directory mailer, worker availability routing, and one-word technician closure (`"dn"`).

---

## Repository Structure

```text
resolveiq/
├── ai-engine/          # Stateless FastAPI LLM triage & embedding duplicate detection (:8001)
├── backend/            # Auth, complaints, guardrailed auto-dispatch, duplicates, incidents, analytics (:8000)
├── frontend/           # React 19 + TypeScript + Vite 8 + Tailwind + Recharts web app (:5173)
├── whatsapp-bot/       # Standalone Meta WhatsApp Cloud API webhook, queue & dispatch UI (:8002)
├── docs/               # API contract, DB schema, integration guide, development status
├── .github/workflows/  # GitHub Actions CI running pytest & Vite build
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
- PostgreSQL **16** (optional — SQLite works out-of-the-box for local dev, or `docker compose up -d` starts PostgreSQL)

### 1. Clone Repository
```bash
git clone https://github.com/saisuryateja-git/resolveiq.git
cd resolveiq
```

### 2. Start AI Engine (`http://127.0.0.1:8001`)
```bash
cd ai-engine
pip install -r requirements.txt
cp .env.example .env   # Set GEMINI_API_KEY and LLM_PROVIDER=gemini
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

### 3. Start Core Backend (`http://127.0.0.1:8000`)
```bash
cd backend
pip install -r requirements.txt
cp .env.example .env   # Use DATABASE_URL=sqlite:///./resolveiq_dev.db (or PostgreSQL) & AUTO_DISPATCH_ENABLED=true
# Optional for PostgreSQL: alembic upgrade head
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 4. Start Frontend (`http://127.0.0.1:5173`)
```bash
cd frontend
npm install --legacy-peer-deps
echo "VITE_API_BASE_URL=http://127.0.0.1:8000" > .env
npm run dev            # Runs: vite --port=5173 --host=0.0.0.0
```

### 5. Optional: Start WhatsApp Dispatch Bot (`http://127.0.0.1:8002`)
```bash
cd whatsapp-bot
pip install -r requirements.txt
cp .env.example .env   # Add META_ACCESS_TOKEN, META_PHONE_NUMBER_ID, META_VERIFY_TOKEN
uvicorn app.main:app --host 0.0.0.0 --port 8002
```

---

## Verified Test Results

All module suites and builds were executed and verified passing on branch `develop`:

| Module | Command | Observed Result |
| :--- | :--- | :--- |
| **`ai-engine/`** | `pytest -v` | **22 passed** in `0.64s` |
| **`backend/`** | `pytest -v` | **47 passed** in `21.60s` |
| **`whatsapp-bot/`** | `pytest -v` | **4 passed** in `12.49s` |
| **`frontend/`** | `npm run lint` (`tsc --noEmit`) & `npm run build` | **0 TypeScript errors** · `3032` modules built in `1.04s` |
| **Total Automated Tests** | `pytest` across Python services | **73 passed** (`22 + 47 + 4`) |

### Live 3-Service Browser E2E Verification
Verified end-to-end in headless Chromium (`1440x900`) against live Gemini (`:8001`), FastAPI + SQLite (`:8000`), and Vite (`:5173`) with **0 console errors, 0 page errors, and 0 HTTP `>=400` responses**:
- Student login (`student@resolveiq.com`) -> submitted Hostel Block B water complaint -> live Gemini triage (`Maintenance` / `Water Supply`, `High`, `Facilities`, `95%` confidence) -> guardrailed auto-dispatch created Incident + Assignment (`In Incident`, `Auto-Assigned (Override)`).
- Submitted paraphrased Block B complaint -> verified `AI Failed` graceful fallback & `Retry AI Analysis` recovery -> Admin login (`admin@resolveiq.com`) -> `Detect Duplicates` via `gemini-embedding-001` surfaced `96.8% match` -> `Confirm` duplicate -> verified live Operational Analytics charts & Incidents list.

---

## Tier B Live Gemini Benchmark

Measured directly against live Gemini (`gemini-3.5-flash-lite` + `gemini-embedding-001`, threshold `0.80`) in [`ai-engine/validation/wild_benchmark_results.json`](ai-engine/validation/wild_benchmark_results.json):

| Metric | Measured Result |
| :--- | :--- |
| **Wild Inputs Validated (`/analyze`)** | **15 / 15 (100%)** HTTP 200 & strict Pydantic contract valid (incl. Hinglish & typos) |
| **Category & Department Accuracy** | **15 / 15 (100%)** category match · **15 / 15 (100%)** department match |
| **Guardrailed Autonomy Split** | **14** `auto_assign_with_override` · **1** `human_review_required` (ambiguous `0.10` confidence input) |
| **Analyze Latency** | **5,114.1 ms** median · **5,148.4 ms** mean · **10,750.6 ms** p95 |
| **Duplicate Separation (`@ 0.80`)** | **6 / 6 (100%)** accuracy · **0.9304** true-duplicate mean vs **0.7550** non-duplicate mean |
| **Duplicate Pair Extremes** | Paraphrases up to **0.9744** vs same-block distinct issue **0.7993** (median **849.1 ms**) |

---

## Tech Stack

- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS v4, TanStack React Query, Recharts, Framer Motion, Zod, Sonner
- **Backend & WhatsApp Service:** Python, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, PyJWT, bcrypt, HTTPX
- **Database:** PostgreSQL 16 (production / Docker) & SQLite (zero-config local dev / CI tests)
- **AI & Messaging:** Gemini (`gemini-3.5-flash-lite` / `gemini-embedding-001`), Meta WhatsApp Cloud API (`v21.0`)
- **Verification & CI:** Pytest (`73` total tests), TypeScript (`tsc --noEmit`), Playwright E2E, GitHub Actions CI

---

## Documentation

- [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) — REST request/response & error format specifications
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) — Relational tables, enums, and status history design
- [`docs/INTEGRATION_GUIDE.md`](docs/INTEGRATION_GUIDE.md) — Cross-service setup between Frontend, Backend, and AI Engine
- [`docs/DEVELOPMENT_STATUS.md`](docs/DEVELOPMENT_STATUS.md) — Backend & AI Engine verification log
- [`whatsapp-bot/README.md`](whatsapp-bot/README.md) — Meta WhatsApp webhook & plumber dispatch workflow
