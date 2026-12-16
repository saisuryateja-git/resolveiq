# Contributing to ResolveIQ

## Repository Workflow

1. Create a focused feature branch off `main` (`git checkout -b feature/<topic>`).
2. Keep shared contracts synchronized with [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) and [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md).
3. Never commit `.env` files, database dumps (`*.db`, `*.sqlite`), or API keys (`META_ACCESS_TOKEN`, `GEMINI_API_KEY`, `JWT_SECRET`).

## Running All Checks Locally

```bash
# AI Engine tests
cd ai-engine && pytest -v

# Backend tests
cd ../backend && pytest -v

# WhatsApp Dispatch Bot tests
cd ../whatsapp-bot && pytest -v

# Frontend typecheck & production build
cd ../frontend && npm install --legacy-peer-deps && npm run lint && npm run build
```
