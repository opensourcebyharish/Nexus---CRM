from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_permission
from app.models.crm import Customer, Deal, Pipeline
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.deal import (
    DEAL_STAGES,
    STAGE_DEFAULT_PROBABILITY,
    DealCreate,
    DealOut,
    DealStageUpdate,
    DealUpdate,
)
from app.services.audit_service import log_activity, log_audit
from app.services.notification_service import create_notification

router = APIRouter(prefix="/deals", tags=["Deals & Pipeline"])


def _to_deal_out(deal: Deal) -> DealOut:
    return DealOut(
        id=deal.id,
        organization_id=deal.organization_id,
        pipeline_id=deal.pipeline_id,
        customer_id=deal.customer_id,
        lead_id=deal.lead_id,
        owner_id=deal.owner_id,
        customer_name=deal.customer.company if deal.customer else None,
        owner_name=deal.owner.full_name if deal.owner else None,
        name=deal.name,
        value=deal.value,
        expected_close_date=deal.expected_close_date,
        stage=deal.stage,
        probability=deal.probability,
        weighted_value=round(deal.value * (deal.probability / 100.0), 2),
        description=deal.description,
        lost_reason=deal.lost_reason,
        closed_at=deal.closed_at,
        created_at=deal.created_at,
        updated_at=deal.updated_at,
    )


@router.get("", response_model=List[DealOut])
def list_deals(
    stage: Optional[str] = None,
    owner_id: Optional[int] = None,
    customer_id: Optional[int] = None,
    current_user: User = Depends(require_permission("deals:read")),
    db: Session = Depends(get_db),
):
    query = db.query(Deal).filter(Deal.organization_id == current_user.organization_id)
    if stage:
        query = query.filter(Deal.stage == stage)
    if owner_id:
        query = query.filter(Deal.owner_id == owner_id)
    if customer_id:
        query = query.filter(Deal.customer_id == customer_id)

    deals = query.order_by(Deal.updated_at.desc()).all()
    return [_to_deal_out(d) for d in deals]


@router.post("", response_model=DealOut, status_code=status.HTTP_201_CREATED)
def create_deal(
    payload: DealCreate,
    current_user: User = Depends(require_permission("deals:write")),
    db: Session = Depends(get_db),
):
    if payload.stage not in DEAL_STAGES:
        raise HTTPException(status_code=400, detail="Invalid deal stage")

    pipeline = (
        db.query(Pipeline)
        .filter(Pipeline.organization_id == current_user.organization_id, Pipeline.is_default == 1)
        .first()
    )
    deal = Deal(
        organization_id=current_user.organization_id,
        pipeline_id=pipeline.id if pipeline else None,
        owner_id=payload.owner_id or current_user.id,
        closed_at=datetime.now(timezone.utc) if payload.stage in ("Won", "Lost") else None,
        **payload.model_dump(exclude={"owner_id"}),
    )
    db.add(deal)
    db.flush()

    log_activity(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        entity_type="deal",
        entity_id=deal.id,
        activity_type="deal_update",
        subject=f"Deal '{deal.name}' created in {deal.stage}",
    )
    db.commit()
    db.refresh(deal)
    return _to_deal_out(deal)


@router.put("/{deal_id}", response_model=DealOut)
def update_deal(
    deal_id: int,
    payload: DealUpdate,
    current_user: User = Depends(require_permission("deals:write")),
    db: Session = Depends(get_db),
):
    deal = (
        db.query(Deal)
        .filter(Deal.id == deal_id, Deal.organization_id == current_user.organization_id)
        .first()
    )
    if not deal:
        raise HTTPException(status_code=404, detail="Deal not found")

    data = payload.model_dump(exclude_unset=True)
    if "stage" in data and data["stage"] not in DEAL_STAGES:
        raise HTTPException(status_code=400, detail="Invalid deal stage")

    for field, val in data.items():
        setattr(deal, field, val)

    db.commit()
    db.refresh(deal)
    return _to_deal_out(deal)


@router.patch("/{deal_id}/stage", response_model=DealOut)
def update_deal_stage(
    deal_id: int,
    payload: DealStageUpdate,
    current_user: User = Depends(require_permission("deals:write")),
    db: Session = Depends(get_db),
):
    if payload.stage not in DEAL_STAGES:
        raise HTTPException(status_code=400, detail="Invalid deal stage")

    deal = (
        db.query(Deal)
        .filter(Deal.id == deal_id, Deal.organization_id == current_user.organization_id)
        .first()
    )
    if not deal:
        raise HTTPException(status_code=404, detail="Deal not found")

    old_stage = deal.stage
    deal.stage = payload.stage
    deal.probability = (
        payload.probability
        if payload.probability is not None
        else STAGE_DEFAULT_PROBABILITY.get(payload.stage, deal.probability)
    )
    if payload.lost_reason:
        deal.lost_reason = payload.lost_reason

    if payload.stage in ("Won", "Lost"):
        deal.closed_at = datetime.now(timezone.utc)
        if payload.stage == "Won" and deal.customer_id:
            cust = db.query(Customer).filter(Customer.id == deal.customer_id).first()
            if cust and old_stage != "Won":
                cust.lifetime_value = (cust.lifetime_value or 0.0) + deal.value
    else:
        deal.closed_at = None

    if old_stage != payload.stage:
        log_activity(
            db,
            organization_id=current_user.organization_id,
            user_id=current_user.id,
            entity_type="deal",
            entity_id=deal.id,
            activity_type="deal_update",
            subject=f"Deal moved from {old_stage} to {payload.stage}",
        )
        if deal.owner_id and deal.owner_id != current_user.id:
            create_notification(
                db,
                organization_id=current_user.organization_id,
                user_id=deal.owner_id,
                title="Deal Stage Updated",
                message=f"'{deal.name}' moved from {old_stage} to {payload.stage}.",
                category="deal",
                link="/pipeline",
            )

    db.commit()
    db.refresh(deal)
    return _to_deal_out(deal)


@router.delete("/{deal_id}", response_model=MessageResponse)
def delete_deal(
    deal_id: int,
    current_user: User = Depends(require_permission("deals:delete")),
    db: Session = Depends(get_db),
):
    deal = (
        db.query(Deal)
        .filter(Deal.id == deal_id, Deal.organization_id == current_user.organization_id)
        .first()
    )
    if not deal:
        raise HTTPException(status_code=404, detail="Deal not found")

    log_audit(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="DEAL_DELETED",
        resource_type="deal",
        resource_id=deal.id,
        details=f"Deleted deal {deal.name}",
    )
    db.delete(deal)
    db.commit()
    return MessageResponse(message="Deal deleted successfully")
