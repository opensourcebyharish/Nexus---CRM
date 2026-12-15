# Nexus CRM — Deployment Guide

## Environment Variables
Copy `.env.example` to `.env` and configure:
- `SECRET_KEY`: Cryptographically random 32+ character string for JWT signing.
- `DATABASE_URL`: PostgreSQL connection string (e.g., `postgresql+psycopg2://nexus:password@db:5432/nexus_crm`). Defaults to SQLite (`sqlite:///./nexus_crm.db`) for local dev.
- `CORS_ORIGINS`: Comma-separated list of allowed frontend origins.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`: Optional SMTP credentials for outbound emails.
- `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`: Optional OpenAI-compatible LLM credentials for AI features.

## Docker Compose Production Deployment
```bash
docker compose up --build -d
```
This starts:
1. `db` (PostgreSQL 16 with persistent volume `postgres_data`)
2. `backend` (FastAPI + Uvicorn on port `8000`)
3. `frontend` (Nginx serving production Vite bundle on port `3000`)

Run database migrations inside the backend container if needed:
```bash
docker compose exec backend alembic upgrade head
```
