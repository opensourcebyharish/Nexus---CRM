from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_permission
from app.core.rate_limit import rate_limit_ai
from app.models.crm import Customer, Lead
from app.models.user import User
from app.schemas.ai import (
    AIAssistantRequest,
    AIAssistantResponse,
    CustomerSummaryRequest,
    CustomerSummaryResponse,
    GenerateEmailRequest,
    GenerateEmailResponse,
    LeadScoreRequest,
    LeadScoreResponse,
)
from app.services.ai_service import (
    ask_crm_assistant,
    generate_sales_email,
    score_lead,
    summarize_customer,
)

router = APIRouter(prefix="/ai", tags=["AI Assistant"])


@router.post("/lead-score", response_model=LeadScoreResponse, dependencies=[Depends(rate_limit_ai)])
async def ai_lead_score(
    payload: LeadScoreRequest,
    current_user: User = Depends(require_permission("ai:use")),
    db: Session = Depends(get_db),
):
    lead = (
        db.query(Lead)
        .filter(Lead.id == payload.lead_id, Lead.organization_id == current_user.organization_id)
        .first()
    )
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    return await score_lead(db, lead)


@router.post("/generate-email", response_model=GenerateEmailResponse, dependencies=[Depends(rate_limit_ai)])
async def ai_generate_email(
    payload: GenerateEmailRequest,
    current_user: User = Depends(require_permission("ai:use")),
    db: Session = Depends(get_db),
):
    return await generate_sales_email(
        db,
        organization_id=current_user.organization_id,
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        tone=payload.tone,
        goal=payload.goal,
    )


@router.post("/customer-summary", response_model=CustomerSummaryResponse, dependencies=[Depends(rate_limit_ai)])
async def ai_customer_summary(
    payload: CustomerSummaryRequest,
    current_user: User = Depends(require_permission("ai:use")),
    db: Session = Depends(get_db),
):
    customer = (
        db.query(Customer)
        .filter(Customer.id == payload.customer_id, Customer.organization_id == current_user.organization_id)
        .first()
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return await summarize_customer(db, customer)


@router.post("/assistant", response_model=AIAssistantResponse, dependencies=[Depends(rate_limit_ai)])
async def ai_assistant(
    payload: AIAssistantRequest,
    current_user: User = Depends(require_permission("ai:use")),
    db: Session = Depends(get_db),
):
    return await ask_crm_assistant(db, current_user, payload.question)
