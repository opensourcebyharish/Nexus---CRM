from typing import Optional
from sqlalchemy.orm import Session
from app.models.audit import AuditLog
from app.models.workflow import Activity


def log_audit(
    db: Session,
    organization_id: int,
    user_id: Optional[int],
    action: str,
    resource_type: str,
    resource_id: Optional[int] = None,
    details: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> AuditLog:
    entry = AuditLog(
        organization_id=organization_id,
        user_id=user_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        details=details,
        ip_address=ip_address,
    )
    db.add(entry)
    return entry


def log_activity(
    db: Session,
    organization_id: int,
    user_id: Optional[int],
    entity_type: str,
    entity_id: int,
    activity_type: str,
    subject: str,
    description: Optional[str] = None,
) -> Activity:
    act = Activity(
        organization_id=organization_id,
        user_id=user_id,
        entity_type=entity_type,
        entity_id=entity_id,
        activity_type=activity_type,
        subject=subject,
        description=description,
    )
    db.add(act)
    return act
