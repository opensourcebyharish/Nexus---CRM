from typing import List, Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.models.workflow import Activity, Note
from app.schemas.activity import (
    ActivityCreate,
    ActivityOut,
    NoteCreate,
    NoteOut,
    SendEmailRequest,
    SendEmailResponse,
)
from app.services.audit_service import log_activity
from app.services.email_service import send_crm_email

router = APIRouter(tags=["Activities, Notes & Email"])


@router.get("/activities", response_model=List[ActivityOut])
def list_activities(
    entity_type: Optional[str] = None,
    entity_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Activity).filter(Activity.organization_id == current_user.organization_id)
    if entity_type:
        query = query.filter(Activity.entity_type == entity_type)
    if entity_id:
        query = query.filter(Activity.entity_id == entity_id)
    acts = query.order_by(Activity.created_at.desc()).limit(100).all()
    return [
        ActivityOut(
            id=a.id,
            organization_id=a.organization_id,
            user_id=a.user_id,
            user_name=a.user.full_name if a.user else "System",
            entity_type=a.entity_type,
            entity_id=a.entity_id,
            activity_type=a.activity_type,
            subject=a.subject,
            description=a.description,
            created_at=a.created_at,
        )
        for a in acts
    ]


@router.post("/activities", response_model=ActivityOut, status_code=status.HTTP_201_CREATED)
def create_activity(
    payload: ActivityCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    act = log_activity(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        activity_type=payload.activity_type,
        subject=payload.subject,
        description=payload.description,
    )
    db.commit()
    db.refresh(act)
    return ActivityOut(
        id=act.id,
        organization_id=act.organization_id,
        user_id=act.user_id,
        user_name=current_user.full_name,
        entity_type=act.entity_type,
        entity_id=act.entity_id,
        activity_type=act.activity_type,
        subject=act.subject,
        description=act.description,
        created_at=act.created_at,
    )


@router.get("/notes", response_model=List[NoteOut])
def list_notes(
    entity_type: str,
    entity_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notes = (
        db.query(Note)
        .filter(
            Note.organization_id == current_user.organization_id,
            Note.entity_type == entity_type,
            Note.entity_id == entity_id,
        )
        .order_by(Note.created_at.desc())
        .all()
    )
    return [
        NoteOut(
            id=n.id,
            organization_id=n.organization_id,
            author_id=n.author_id,
            author_name=n.author.full_name if n.author else None,
            entity_type=n.entity_type,
            entity_id=n.entity_id,
            content=n.content,
            attachment_name=n.attachment_name,
            created_at=n.created_at,
        )
        for n in notes
    ]


@router.post("/notes", response_model=NoteOut, status_code=status.HTTP_201_CREATED)
def create_note(
    payload: NoteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = Note(
        organization_id=current_user.organization_id,
        author_id=current_user.id,
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        content=payload.content,
        attachment_name=payload.attachment_name,
    )
    db.add(note)
    log_activity(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        activity_type="note",
        subject="Added internal note",
        description=payload.content[:200],
    )
    db.commit()
    db.refresh(note)
    return NoteOut(
        id=note.id,
        organization_id=note.organization_id,
        author_id=note.author_id,
        author_name=current_user.full_name,
        entity_type=note.entity_type,
        entity_id=note.entity_id,
        content=note.content,
        attachment_name=note.attachment_name,
        created_at=note.created_at,
    )


@router.post("/email/send", response_model=SendEmailResponse)
def send_email(
    payload: SendEmailRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sent, configured, message = send_crm_email(payload.to_email, payload.subject, payload.body)
    if sent and payload.entity_type and payload.entity_id:
        log_activity(
            db,
            organization_id=current_user.organization_id,
            user_id=current_user.id,
            entity_type=payload.entity_type,
            entity_id=payload.entity_id,
            activity_type="email",
            subject=f"Email sent: {payload.subject}",
            description=f"To: {payload.to_email}",
        )
        db.commit()
    return SendEmailResponse(sent=sent, configured=configured, message=message)
