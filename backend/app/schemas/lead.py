from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field


LEAD_STATUSES = {"New", "Contacted", "Qualified", "Unqualified", "Converted"}
LEAD_PRIORITIES = {"Low", "Medium", "High", "Urgent"}


class LeadBase(BaseModel):
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    email: EmailStr
    phone: Optional[str] = Field(None, max_length=50)
    company: Optional[str] = Field(None, max_length=200)
    job_title: Optional[str] = Field(None, max_length=150)
    source: str = Field(default="Website", max_length=80)
    industry: Optional[str] = Field(None, max_length=120)
    status: str = Field(default="New", max_length=40)
    priority: str = Field(default="Medium", max_length=30)
    owner_id: Optional[int] = None
    estimated_value: float = Field(default=0.0, ge=0.0)
    notes: Optional[str] = None
    last_contacted_at: Optional[datetime] = None


class LeadCreate(LeadBase):
    pass


class LeadUpdate(BaseModel):
    first_name: Optional[str] = Field(None, min_length=1, max_length=100)
    last_name: Optional[str] = Field(None, min_length=1, max_length=100)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    job_title: Optional[str] = None
    source: Optional[str] = None
    industry: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    owner_id: Optional[int] = None
    estimated_value: Optional[float] = Field(None, ge=0.0)
    notes: Optional[str] = None
    last_contacted_at: Optional[datetime] = None


class LeadConvertRequest(BaseModel):
    create_deal: bool = True
    deal_name: Optional[str] = None
    deal_value: Optional[float] = Field(None, ge=0.0)
    customer_type: str = "SMB"


class LeadOut(LeadBase):
    id: int
    organization_id: int
    owner_name: Optional[str] = None
    converted_customer_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
