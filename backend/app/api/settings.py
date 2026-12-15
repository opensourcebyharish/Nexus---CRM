from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user, require_permission
from app.models.audit import AuditLog
from app.models.user import Organization, User
from app.schemas.settings import (
    AuditLogOut,
    IntegrationStatusOut,
    OrganizationOut,
    OrganizationUpdate,
)

router = APIRouter(prefix="/settings", tags=["Settings & Audit"])


@router.get("/organization", response_model=OrganizationOut)
def get_organization(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = db.query(Organization).filter(Organization.id == current_user.organization_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return org


@router.put("/organization", response_model=OrganizationOut)
def update_organization(
    payload: OrganizationUpdate,
    current_user: User = Depends(require_permission("settings:manage")),
    db: Session = Depends(get_db),
):
    org = db.query(Organization).filter(Organization.id == current_user.organization_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(org, field, val)
    db.commit()
    db.refresh(org)
    return org


@router.get("/integrations", response_model=IntegrationStatusOut)
def get_integrations_status(
    current_user: User = Depends(get_current_user),
):
    return IntegrationStatusOut(
        smtp_configured=settings.is_smtp_configured,
        smtp_host=settings.SMTP_HOST if settings.is_smtp_configured else None,
        smtp_from=settings.SMTP_FROM_EMAIL if settings.is_smtp_configured else None,
        ai_configured=settings.is_ai_configured,
        ai_model=settings.LLM_MODEL if settings.is_ai_configured else None,
        ai_base_url=settings.LLM_BASE_URL if settings.is_ai_configured else None,
    )


@router.get("/audit-logs", response_model=List[AuditLogOut])
def get_audit_logs(
    current_user: User = Depends(require_permission("audit:read")),
    db: Session = Depends(get_db),
):
    return (
        db.query(AuditLog)
        .filter(AuditLog.organization_id == current_user.organization_id)
        .order_by(AuditLog.created_at.desc())
        .limit(100)
        .all()
    )
