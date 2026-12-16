# ResolveIQ — AI Engine

Stateless intelligence microservice for **ResolveIQ** (`ai-engine/`). Converts natural-language complaints into structured, validated incident intelligence and semantic duplicate matches without owning database state, authentication, or incident lifecycle mutations.

## Capabilities

- **Complaint Classification & Extraction (`POST /analyze`):** Category, subcategory, 1-sentence summary, `affected_people`, `duration`, `confidence`, and `reasoning`.
- **Calibrated Priority Assessment:** 4-level priority rubric (`low`, `medium`, `high`, `critical`) weighing severity, affected people, duration, health/safety impact, and operational disruption—with explicit explanation and non-probability `confidence` disclaimer.
- **Configurable Department Routing:** Maps to `facilities`, `hostel_administration`, `academic_office`, `security`, `administration`, `sanitation`, `it_support`, or `other` (falls back to `other` with uncertainty notes when ambiguous rather than inventing a department).
- **Backend-Aligned Categories:** Strictly emits `maintenance`, `safety`, `cleanliness`, `academics`, `administration`, `hostel`, `infrastructure`, `welfare`, or `other`, with `subcategory` and `duration` capped at 64 chars.
- **Advisory Next Actions:** Concise, actionable recommendations that never claim an action has already been executed.
- **Guardrailed Autonomy Metadata (`triage_mode` & `auto_dispatch_eligible`):** Deterministically sets `auto_dispatch_eligible=true` (`triage_mode="auto_assign_with_override"`) only when `confidence >= 0.80` and both `category` and `department` are non-`other`; ambiguous/low-confidence cases emit `human_review_required`. Safely ignored by backends using `extra="ignore"` unless opted in.
- **Semantic Duplicate Detection (`POST /detect-duplicates`):** Computes cosine similarity via configurable embeddings (`gemini-embedding-001`, `openai_compatible`, or `sentence_transformers`) and reuses backend-supplied `embedding` vectors when provided. Preserves original complaints and returns candidate matches for backend/admin review.
- **Strict Validation & Safe Failures:** Parses and validates all LLM responses through Pydantic schemas. Returns explicit `502`/`503`/`504` JSON errors instead of fabricating AI outputs on failure.

## Setup & Run

```bash
cd ai-engine
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# Edit .env and set LLM_API_KEY (or GEMINI_API_KEY)

uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```

Verify health:

```bash
curl http://127.0.0.1:8001/health
```

## API Reference

### `GET /health`

Returns service readiness, configured provider/model identifiers, duplicate threshold, and configuration boolean flags (never exposes API keys).

### `POST /analyze`

Request:
```json
{
  "title": "Water supply problem",
  "description": "Water supply has stopped in Hostel Block B. Around 20 students are affected and it has been two days.",
  "location": "Hostel Block B"
}
```

Response (`200 OK`):
```json
{
  "category": "maintenance",
  "subcategory": "water_supply",
  "priority": "critical",
  "department": "facilities",
  "summary": "Water unavailable in Hostel Block B for two days affecting around 20 students.",
  "affected_people": 20,
  "duration": "2 days",
  "recommended_actions": [
    "Inspect the water supply system in Hostel Block B",
    "Notify hostel administration",
    "Arrange temporary drinking water for affected students"
  ],
  "confidence": 0.92,
  "reasoning": "Extended water unavailability affects multiple students and poses sanitation/health risks.",
  "triage_mode": "auto_assign_with_override",
  "auto_dispatch_eligible": true
}
```

### `POST /detect-duplicates`

Request (supports backend nested `complaint` format; `existing_complaints[i].embedding` is optional):
```json
{
  "complaint": {
    "id": "11111111-1111-1111-1111-111111111111",
    "title": "Water supply problem",
    "description": "No water in Hostel Block B.",
    "location": "Hostel Block B"
  },
  "existing_complaints": [
    {
      "id": "22222222-2222-2222-2222-222222222222",
      "title": "Water issue",
      "description": "Water supply stopped in Block B.",
      "location": "Hostel Block B"
    }
  ]
}
```

Response (`200 OK`, `similarity` clamped to `[0.0, 1.0]`):
```json
{
  "matches": [
    {
      "complaint_id": "22222222-2222-2222-2222-222222222222",
      "similarity": 0.91,
      "is_potential_duplicate": true
    }
  ]
}
```

### Error Format

| HTTP Status | `error` Code | Cause |
| :--- | :--- | :--- |
| `422` | FastAPI validation error | Invalid/empty request body |
| `502` | `llm_provider_error` / `llm_output_invalid` / `embedding_service_error` | Upstream provider error or malformed/schema-invalid LLM output |
| `503` | `ai_service_not_configured` | Missing API key or unsupported provider config |
| `504` | `llm_timeout` / `embedding_timeout` | Upstream provider exceeded `LLM_TIMEOUT_SECONDS` |

## Measured Tier B Wild-Input Benchmark (Live Gemini)

Reproducible via [`scripts/run_wild_benchmark.py`](scripts/run_wild_benchmark.py) (results logged in [`validation/wild_benchmark_results.json`](validation/wild_benchmark_results.json)) using live `gemini-3.5-flash-lite` + `gemini-embedding-001` across **15 messy campus complaints** (typos, Hinglish, safety hazards, multi-issue, vague inputs) and **6 duplicate/non-duplicate pairs**:

| Metric | Measured Result |
| :--- | :--- |
| **`/analyze` HTTP 200 & Contract Valid** | **`15 / 15` (`100%`)** |
| **Category & Department Match Rate** | **`15 / 15` (`100%`)** |
| **Priority Distribution (Calibrated)** | `high: 9`, `medium: 3`, `low: 2`, `critical: 1` |
| **Guardrailed Autonomy Split** | `auto_assign_with_override: 14`, `human_review_required: 1` (vague input, `conf=0.10`) |
| **`/analyze` Latency (Live Gemini)** | Median `5,114 ms` · Mean `5,148 ms` · p95 `10,751 ms` |
| **Duplicate Separation (`@ 0.80` threshold)** | **`6 / 6` (`100%`)** · True dup mean `0.9304` vs. Non-dup mean `0.7550` |
| **Closest Non-Duplicate Edge Case** | Same-block diff issue (`Hostel Block B` water vs. window latch) scored `0.7993` (`< 0.80`) |

## Tests

Run offline unit & API contract tests (`22 passed` using `httpx.MockTransport`, no live API key required):

```bash
cd ai-engine
pytest -v
```

Re-run the live Tier B wild-input benchmark (requires `LLM_API_KEY` in `.env`):

```bash
cd ai-engine
python scripts/run_wild_benchmark.py
```
