from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    activities,
    ai,
    analytics,
    auth,
    customers,
    deals,
    leads,
    notifications,
    settings as settings_router,
    tasks,
    users,
)
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.core.seed import ensure_roles_and_permissions


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_roles_and_permissions(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Nexus CRM — AI-Powered Customer Relationship Management Platform API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

prefix = settings.API_V1_PREFIX
app.include_router(auth.router, prefix=prefix)
app.include_router(users.router, prefix=prefix)
app.include_router(leads.router, prefix=prefix)
app.include_router(customers.router, prefix=prefix)
app.include_router(deals.router, prefix=prefix)
app.include_router(tasks.router, prefix=prefix)
app.include_router(activities.router, prefix=prefix)
app.include_router(analytics.router, prefix=prefix)
app.include_router(ai.router, prefix=prefix)
app.include_router(notifications.router, prefix=prefix)
app.include_router(settings_router.router, prefix=prefix)


@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "app": settings.APP_NAME}
