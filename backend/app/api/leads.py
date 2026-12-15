import csv
import io
import math
from typing import Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_permission
from app.models.crm import Customer, Deal, Lead
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.lead import (
    LEAD_STATUSES,
    LeadConvertRequest,
    LeadCreate,
    LeadOut,
    LeadUpdate,
)
from app.services.audit_service import log_activity, log_audit
from app.services.notification_service import create_notification

router = APIRouter(prefix="/leads", tags=["Leads"])


def _to_lead_out(lead: Lead) -> LeadOut:
    return LeadOut(
        id=lead.id,
        organization_id=lead.organization_id,
        owner_id=lead.owner_id,
        owner_name=lead.owner.full_name if lead.owner else None,
        first_name=lead.first_name,
        last_name=lead.last_name,
        email=lead.email,
        phone=lead.phone,
        company=lead.company,
        job_title=lead.job_title,
        source=lead.source,
        industry=lead.industry,
        status=lead.status,
        priority=lead.priority,
        estimated_value=lead.estimated_value,
        notes=lead.notes,
        last_contacted_at=lead.last_contacted_at,
        converted_customer_id=lead.converted_customer_id,
        created_at=lead.created_at,
        updated_at=lead.updated_at,
    )


@router.get("", response_model=PaginatedResponse[LeadOut])
def list_leads(
    search: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    source: Optional[str] = None,
    priority: Optional[str] = None,
    owner_id: Optional[int] = None,
    sort_by: str = "created_at",
    sort_dir: str = "desc",
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_permission("leads:read")),
    db: Session = Depends(get_db),
):
    query = db.query(Lead).filter(Lead.organization_id == current_user.organization_id)

    if search:
        term = f"%{search}%"
        query = query.filter(
            or_(
                Lead.first_name.ilike(term),
                Lead.last_name.ilike(term),
                Lead.email.ilike(term),
                Lead.company.ilike(term),
            )
        )
    if status_filter:
        query = query.filter(Lead.status == status_filter)
    if source:
        query = query.filter(Lead.source == source)
    if priority:
        query = query.filter(Lead.priority == priority)
    if owner_id:
        query = query.filter(Lead.owner_id == owner_id)

    sort_col = getattr(Lead, sort_by, Lead.created_at)
    query = query.order_by(sort_col.desc() if sort_dir == "desc" else sort_col.asc())

    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    total_pages = max(1, math.ceil(total / page_size))

    return PaginatedResponse(
        items=[_to_lead_out(l) for l in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.post("", response_model=LeadOut, status_code=status.HTTP_201_CREATED)
def create_lead(
    payload: LeadCreate,
    current_user: User = Depends(require_permission("leads:write")),
    db: Session = Depends(get_db),
):
    if payload.status not in LEAD_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid lead status")

    owner_id = payload.owner_id or current_user.id
    lead = Lead(
        organization_id=current_user.organization_id,
        owner_id=owner_id,
        **payload.model_dump(exclude={"owner_id"}),
    )
    db.add(lead)
    db.flush()

    log_activity(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        entity_type="lead",
        entity_id=lead.id,
        activity_type="status_change",
        subject=f"Lead created with status {lead.status}",
    )
    if owner_id and owner_id != current_user.id:
        create_notification(
            db,
            organization_id=current_user.organization_id,
            user_id=owner_id,
            title="New Lead Assigned",
            message=f"{lead.first_name} {lead.last_name} ({lead.company or 'No company'}) was assigned to you.",
            category="lead",
            link=f"/leads/{lead.id}",
        )

    db.commit()
    db.refresh(lead)
    return _to_lead_out(lead)


@router.get("/export-csv")
def export_leads_csv(
    status_filter: Optional[str] = Query(None, alias="status"),
    current_user: User = Depends(require_permission("leads:read")),
    db: Session = Depends(get_db),
):
    query = db.query(Lead).filter(Lead.organization_id == current_user.organization_id)
    if status_filter:
        query = query.filter(Lead.status == status_filter)
    leads = query.order_by(Lead.created_at.desc()).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "First Name", "Last Name", "Email", "Phone", "Company", "Job Title", "Source", "Industry", "Status", "Priority", "Estimated Value", "Created At"])
    for l in leads:
        writer.writerow([l.id, l.first_name, l.last_name, l.email, l.phone or "", l.company or "", l.job_title or "", l.source, l.industry or "", l.status, l.priority, l.estimated_value, l.created_at.isoformat()])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=nexus_leads_export.csv"},
    )


@router.post("/import-csv", response_model=MessageResponse)
async def import_leads_csv(
    file: UploadFile = File(...),
    current_user: User = Depends(require_permission("leads:write")),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are supported")

    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="CSV file exceeds 5MB limit")

    reader = csv.DictReader(io.StringIO(content.decode("utf-8-sig")))
    imported = 0
    for row in reader:
        email = (row.get("email") or row.get("Email") or "").strip()
        first_name = (row.get("first_name") or row.get("First Name") or "").strip()
        last_name = (row.get("last_name") or row.get("Last Name") or "").strip()
        if not email or not first_name:
            continue
        lead = Lead(
            organization_id=current_user.organization_id,
            owner_id=current_user.id,
            first_name=first_name,
            last_name=last_name or "-",
            email=email,
            phone=(row.get("phone") or row.get("Phone") or "").strip() or None,
            company=(row.get("company") or row.get("Company") or "").strip() or None,
            job_title=(row.get("job_title") or row.get("Job Title") or "").strip() or None,
            source=(row.get("source") or row.get("Source") or "CSV Import").strip(),
            industry=(row.get("industry") or row.get("Industry") or "").strip() or None,
            status="New",
            priority="Medium",
            estimated_value=float(row.get("estimated_value") or row.get("Estimated Value") or 0),
        )
        db.add(lead)
        imported += 1

    db.commit()
    return MessageResponse(message=f"Successfully imported {imported} lead(s).")


@router.get("/{lead_id}", response_model=LeadOut)
def get_lead(
    lead_id: int,
    current_user: User = Depends(require_permission("leads:read")),
    db: Session = Depends(get_db),
):
    lead = (
        db.query(Lead)
        .filter(Lead.id == lead_id, Lead.organization_id == current_user.organization_id)
        .first()
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    return _to_lead_out(lead)


@router.put("/{lead_id}", response_model=LeadOut)
def update_lead(
    lead_id: int,
    payload: LeadUpdate,
    current_user: User = Depends(require_permission("leads:write")),
    db: Session = Depends(get_db),
):
    lead = (
        db.query(Lead)
        .filter(Lead.id == lead_id, Lead.organization_id == current_user.organization_id)
        .first()
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    old_status = lead.status
    data = payload.model_dump(exclude_unset=True)
    if "status" in data and data["status"] not in LEAD_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid lead status")

    for field, val in data.items():
        setattr(lead, field, val)

    if "status" in data and data["status"] != old_status:
        log_activity(
            db,
            organization_id=current_user.organization_id,
            user_id=current_user.id,
            entity_type="lead",
            entity_id=lead.id,
            activity_type="status_change",
            subject=f"Status changed from {old_status} to {lead.status}",
        )

    db.commit()
    db.refresh(lead)
    return _to_lead_out(lead)


@router.delete("/{lead_id}", response_model=MessageResponse)
def delete_lead(
    lead_id: int,
    current_user: User = Depends(require_permission("leads:delete")),
    db: Session = Depends(get_db),
):
    lead = (
        db.query(Lead)
        .filter(Lead.id == lead_id, Lead.organization_id == current_user.organization_id)
        .first()
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    log_audit(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="LEAD_DELETED",
        resource_type="lead",
        resource_id=lead.id,
        details=f"Deleted lead {lead.first_name} {lead.last_name}",
    )
    db.delete(lead)
    db.commit()
    return MessageResponse(message="Lead deleted successfully")


@router.post("/{lead_id}/convert", response_model=dict)
def convert_lead(
    lead_id: int,
    payload: LeadConvertRequest,
    current_user: User = Depends(require_permission("leads:write")),
    db: Session = Depends(get_db),
):
    lead = (
        db.query(Lead)
        .filter(Lead.id == lead_id, Lead.organization_id == current_user.organization_id)
        .first()
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    if lead.status == "Converted" and lead.converted_customer_id:
        raise HTTPException(status_code=400, detail="Lead is already converted")

    customer = Customer(
        organization_id=current_user.organization_id,
        owner_id=lead.owner_id or current_user.id,
        name=f"{lead.first_name} {lead.last_name}".strip(),
        company=lead.company or f"{lead.first_name} {lead.last_name}",
        email=lead.email,
        phone=lead.phone,
        industry=lead.industry,
        customer_type=payload.customer_type,
        lifetime_value=lead.estimated_value,
        notes=lead.notes,
    )
    db.add(customer)
    db.flush()

    deal_id = None
    if payload.create_deal:
        deal = Deal(
            organization_id=current_user.organization_id,
            customer_id=customer.id,
            lead_id=lead.id,
            owner_id=lead.owner_id or current_user.id,
            name=payload.deal_name or f"{customer.company} - New Opportunity",
            value=payload.deal_value if payload.deal_value is not None else lead.estimated_value,
            stage="Qualification",
            probability=35,
        )
        db.add(deal)
        db.flush()
        deal_id = deal.id

    lead.status = "Converted"
    lead.converted_customer_id = customer.id

    log_activity(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        entity_type="lead",
        entity_id=lead.id,
        activity_type="status_change",
        subject=f"Lead converted to customer #{customer.id}",
    )
    log_activity(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        entity_type="customer",
        entity_id=customer.id,
        activity_type="status_change",
        subject=f"Customer created from lead {lead.first_name} {lead.last_name}",
    )
    db.commit()
    return {"customer_id": customer.id, "deal_id": deal_id, "message": "Lead converted successfully"}
