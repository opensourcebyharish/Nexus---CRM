from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field

DEAL_STAGES = ["Prospecting", "Qualification", "Proposal", "Negotiation", "Won", "Lost"]
STAGE_DEFAULT_PROBABILITY = {
    "Prospecting": 15,
    "Qualification": 35,
    "Proposal": 60,
    "Negotiation": 80,
    "Won": 100,
    "Lost": 0,
}


class DealBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    customer_id: Optional[int] = None
    lead_id: Optional[int] = None
    owner_id: Optional[int] = None
    value: float = Field(default=0.0, ge=0.0)
    expected_close_date: Optional[datetime] = None
    stage: str = Field(default="Prospecting", max_length=50)
    probability: int = Field(default=15, ge=0, le=100)
    description: Optional[str] = None
    lost_reason: Optional[str] = None


class DealCreate(DealBase):
    pass


class DealUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    customer_id: Optional[int] = None
    lead_id: Optional[int] = None
    owner_id: Optional[int] = None
    value: Optional[float] = Field(None, ge=0.0)
    expected_close_date: Optional[datetime] = None
    stage: Optional[str] = None
    probability: Optional[int] = Field(None, ge=0, le=100)
    description: Optional[str] = None
    lost_reason: Optional[str] = None


class DealStageUpdate(BaseModel):
    stage: str
    probability: Optional[int] = Field(None, ge=0, le=100)
    lost_reason: Optional[str] = None


class DealOut(DealBase):
    id: int
    organization_id: int
    pipeline_id: Optional[int] = None
    customer_name: Optional[str] = None
    owner_name: Optional[str] = None
    weighted_value: float = 0.0
    closed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
