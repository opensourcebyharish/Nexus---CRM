# Nexus CRM — API Reference

Interactive OpenAPI (Swagger) documentation is automatically served by FastAPI at `/docs` and `/redoc`.

## Endpoint Groups

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new user and organization (assigned `Super Admin`)
- `POST /api/auth/login` — Authenticate and receive JWT access + refresh tokens
- `POST /api/auth/refresh` — Rotate access and refresh tokens
- `POST /api/auth/logout` — Log out and record audit event
- `POST /api/auth/forgot-password` — Request password reset token
- `POST /api/auth/reset-password` — Reset password using token
- `GET /api/auth/me` — Get current authenticated user profile

### Leads (`/api/leads`)
- `GET /api/leads` — List leads with search, status, source, priority, owner, sort, and pagination
- `POST /api/leads` — Create a lead
- `GET /api/leads/{id}` — Get lead details
- `PUT /api/leads/{id}` — Update lead
- `DELETE /api/leads/{id}` — Delete lead (requires `leads:delete`)
- `POST /api/leads/{id}/convert` — Convert lead into Customer (and optional Deal)
- `POST /api/leads/import-csv` — Bulk import leads from CSV
- `GET /api/leads/export-csv` — Export filtered leads to CSV

### Customers (`/api/customers`)
- `GET /api/customers` — List customers with search, type, segment, pagination
- `POST /api/customers` — Create customer
- `GET /api/customers/{id}` — Get customer
- `GET /api/customers/{id}/detail` — Get customer with deals, tasks, activities, and notes
- `PUT /api/customers/{id}` — Update customer
- `DELETE /api/customers/{id}` — Delete customer

### Deals & Pipeline (`/api/deals`)
- `GET /api/deals` — List deals
- `POST /api/deals` — Create deal
- `PUT /api/deals/{id}` — Update deal
- `PATCH /api/deals/{id}/stage` — Move deal stage, update probability & LTV, log activity
- `DELETE /api/deals/{id}` — Delete deal

### Tasks (`/api/tasks`)
- `GET /api/tasks` — List tasks (filter by `assigned_to_id`, `is_completed`, `overdue_only`)
- `POST /api/tasks` — Create task
- `PUT /api/tasks/{id}` — Update task
- `PATCH /api/tasks/{id}/complete` — Toggle task completion
- `DELETE /api/tasks/{id}` — Delete task

### Activities, Notes & Email (`/api`)
- `GET /api/activities` / `POST /api/activities`
- `GET /api/notes` / `POST /api/notes`
- `POST /api/email/send` — Send email via configured SMTP (returns `configured: false` if unconfigured)

### Analytics (`/api/analytics`)
- `GET /api/analytics/dashboard` — Full dashboard KPIs and charts (`range_key`: `today`, `7d`, `30d`, `90d`, `custom`)
- `GET /api/analytics/export-csv` — Download CSV analytics report

### AI Assistant (`/api/ai`)
- `POST /api/ai/lead-score` — Transparent lead scoring + AI summary
- `POST /api/ai/generate-email` — Generate contextual sales email (requires `LLM_API_KEY`)
- `POST /api/ai/customer-summary` — Summarize customer history
- `POST /api/ai/assistant` — Natural-language CRM query grounded in real DB metrics

### Notifications & Settings (`/api/notifications`, `/api/settings`)
- `GET /api/notifications`, `PATCH /api/notifications/{id}/read`, `PATCH /api/notifications/read-all`
- `GET /api/settings/organization`, `PUT /api/settings/organization`
- `GET /api/settings/integrations`
- `GET /api/settings/audit-logs`
