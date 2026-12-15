# Nexus CRM — AI-Powered Customer Relationship Management Platform

Nexus CRM is a full-stack, multi-tenant SaaS CRM built with **React + TypeScript + Vite + Tailwind CSS** on the frontend and **FastAPI + SQLAlchemy + Alembic + PostgreSQL/SQLite** on the backend.

## Key Features

- **Authentication & RBAC**: JWT access & refresh tokens, bcrypt password hashing, forgot/reset password, 4 roles (`Super Admin`, `Admin`, `Sales Manager`, `Sales Representative`), organization-level data isolation, rate limiting, and audit logs.
- **Executive Dashboard**: Real-time KPIs, date-range filters (`today`, `7d`, `30d`, `90d`, `custom`), monthly revenue area chart, deal distribution pie chart, lead conversion funnel, customer acquisition trend, rep performance table, and recent activity timeline.
- **Lead Management**: Full CRUD, search/filter/sort/pagination, CSV import & export, AI lead scoring & insights, and one-click conversion to Customer & Deal.
- **Customer Directory**: Account profiles, segmentation, lifetime value tracking, associated deals & tasks, notes, and AI customer summaries.
- **Visual Kanban Sales Pipeline**: Drag-and-drop deal cards across 6 stages (`Prospecting`, `Qualification`, `Proposal`, `Negotiation`, `Won`, `Lost`), weighted pipeline forecasting, and automatic stage activity logging.
- **Tasks & Follow-ups**: List & calendar views, overdue filtering, priority/type tagging, and completion tracking.
- **Nexus AI Assistant**: Natural-language CRM queries grounded in live authenticated database records, transparent lead scoring, and contextual email generation (with explicit configuration boundary when `LLM_API_KEY` is not set).
- **Analytics & Reports**: Printable report view, CSV export, lead source performance, and win/loss analysis.
- **In-App Notifications & Settings**: Real-time notification dropdown, light/dark theme toggle, team management, integration status, and security audit logs.

## Quick Start (Local Development)

### 1. Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```
API docs available at `http://localhost:8000/docs`.

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 3. Running Tests
```powershell
# Backend
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend
cd frontend
npm test
```

## Docker Deployment
```bash
cp .env.example .env
# Edit .env with a secure SECRET_KEY and optional SMTP / LLM keys
docker compose up --build -d
```
Frontend: `http://localhost:3000` | Backend API: `http://localhost:8000/docs`.
