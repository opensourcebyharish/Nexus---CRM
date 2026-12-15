import math
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_permission
from app.models.crm import Customer, Deal
from app.models.user import User
from app.models.workflow import Activity, Note, Task
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.customer import CustomerCreate, CustomerOut, CustomerUpdate
from app.services.audit_service import log_activity, log_audit

router = APIRouter(prefix="/customers", tags=["Customers"])


def _to_customer_out(customer: Customer) -> CustomerOut:
    return CustomerOut(
        id=customer.id,
        organization_id=customer.organization_id,
        owner_id=customer.owner_id,
        owner_name=customer.owner.full_name if customer.owner else None,
        name=customer.name,
        company=customer.company,
        email=customer.email,
        phone=customer.phone,
        website=customer.website,
        industry=customer.industry,
        address=customer.address,
        customer_type=customer.customer_type,
        segment=customer.segment,
        lifetime_value=customer.lifetime_value,
        notes=customer.notes,
        deals_count=len(customer.deals) if customer.deals else 0,
        created_at=customer.created_at,
        updated_at=customer.updated_at,
    )


@router.get("", response_model=PaginatedResponse[CustomerOut])
def list_customers(
    search: Optional[str] = None,
    customer_type: Optional[str] = None,
    segment: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_permission("customers:read")),
    db: Session = Depends(get_db),
):
    query = db.query(Customer).filter(Customer.organization_id == current_user.organization_id)
    if search:
        term = f"%{search}%"
        query = query.filter(
            or_(
                Customer.name.ilike(term),
                Customer.company.ilike(term),
                Customer.email.ilike(term),
            )
        )
    if customer_type:
        query = query.filter(Customer.customer_type == customer_type)
    if segment:
        query = query.filter(Customer.segment == segment)

    query = query.order_by(Customer.created_at.desc())
    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    total_pages = max(1, math.ceil(total / page_size))

    return PaginatedResponse(
        items=[_to_customer_out(c) for c in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.post("", response_model=CustomerOut, status_code=status.HTTP_201_CREATED)
def create_customer(
    payload: CustomerCreate,
    current_user: User = Depends(require_permission("customers:write")),
    db: Session = Depends(get_db),
):
    customer = Customer(
        organization_id=current_user.organization_id,
        owner_id=payload.owner_id or current_user.id,
        **payload.model_dump(exclude={"owner_id"}),
    )
    db.add(customer)
    db.flush()

    log_activity(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        entity_type="customer",
        entity_id=customer.id,
        activity_type="status_change",
        subject=f"Customer {customer.company} created",
    )
    db.commit()
    db.refresh(customer)
    return _to_customer_out(customer)


@router.get("/{customer_id}", response_model=CustomerOut)
def get_customer(
    customer_id: int,
    current_user: User = Depends(require_permission("customers:read")),
    db: Session = Depends(get_db),
):
    customer = (
        db.query(Customer)
        .filter(Customer.id == customer_id, Customer.organization_id == current_user.organization_id)
        .first()
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return _to_customer_out(customer)


@router.get("/{customer_id}/detail")
def get_customer_detail(
    customer_id: int,
    current_user: User = Depends(require_permission("customers:read")),
    db: Session = Depends(get_db),
):
    customer = (
        db.query(Customer)
        .filter(Customer.id == customer_id, Customer.organization_id == current_user.organization_id)
        .first()
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    deals = (
        db.query(Deal)
        .filter(Deal.customer_id == customer.id, Deal.organization_id == current_user.organization_id)
        .all()
    )
    tasks = (
        db.query(Task)
        .filter(Task.customer_id == customer.id, Task.organization_id == current_user.organization_id)
        .all()
    )
    activities = (
        db.query(Activity)
        .filter(
            Activity.organization_id == current_user.organization_id,
            Activity.entity_type == "customer",
            Activity.entity_id == customer.id,
        )
        .order_by(Activity.created_at.desc())
        .all()
    )
    notes = (
        db.query(Note)
        .filter(
            Note.organization_id == current_user.organization_id,
            Note.entity_type == "customer",
            Note.entity_id == customer.id,
        )
        .order_by(Note.created_at.desc())
        .all()
    )

    return {
        "customer": _to_customer_out(customer),
        "deals": [
            {"id": d.id, "name": d.name, "value": d.value, "stage": d.stage, "probability": d.probability}
            for d in deals
        ],
        "tasks": [
            {"id": t.id, "title": t.title, "task_type": t.task_type, "priority": t.priority, "is_completed": t.is_completed, "due_date": t.due_date}
            for t in tasks
        ],
        "activities": [
            {"id": a.id, "activity_type": a.activity_type, "subject": a.subject, "description": a.description, "created_at": a.created_at}
            for a in activities
        ],
        "notes": [
            {"id": n.id, "content": n.content, "attachment_name": n.attachment_name, "created_at": n.created_at}
            for n in notes
        ],
    }


@router.put("/{customer_id}", response_model=CustomerOut)
def update_customer(
    customer_id: int,
    payload: CustomerUpdate,
    current_user: User = Depends(require_permission("customers:write")),
    db: Session = Depends(get_db),
):
    customer = (
        db.query(Customer)
        .filter(Customer.id == customer_id, Customer.organization_id == current_user.organization_id)
        .first()
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(customer, field, val)
    db.commit()
    db.refresh(customer)
    return _to_customer_out(customer)


@router.delete("/{customer_id}", response_model=MessageResponse)
def delete_customer(
    customer_id: int,
    current_user: User = Depends(require_permission("customers:delete")),
    db: Session = Depends(get_db),
):
    customer = (
        db.query(Customer)
        .filter(Customer.id == customer_id, Customer.organization_id == current_user.organization_id)
        .first()
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    log_audit(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="CUSTOMER_DELETED",
        resource_type="customer",
        resource_id=customer.id,
        details=f"Deleted customer {customer.company}",
    )
    db.delete(customer)
    db.commit()
    return MessageResponse(message="Customer deleted successfully")
