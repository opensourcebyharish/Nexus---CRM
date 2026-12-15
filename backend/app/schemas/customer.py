from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class CustomerBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    company: str = Field(..., min_length=1, max_length=200)
    email: EmailStr
    phone: Optional[str] = Field(None, max_length=50)
    website: Optional[str] = Field(None, max_length=255)
    industry: Optional[str] = Field(None, max_length=120)
    address: Optional[str] = None
    customer_type: str = Field(default="SMB", max_length=60)
    segment: str = Field(default="Growth", max_length=60)
    owner_id: Optional[int] = None
    lifetime_value: float = Field(default=0.0, ge=0.0)
    notes: Optional[str] = None


class CustomerCreate(CustomerBase):
    pass


class CustomerUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    company: Optional[str] = Field(None, min_length=1, max_length=200)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    website: Optional[str] = None
    industry: Optional[str] = None
    address: Optional[str] = None
    customer_type: Optional[str] = None
    segment: Optional[str] = None
    owner_id: Optional[int] = None
    lifetime_value: Optional[float] = Field(None, ge=0.0)
    notes: Optional[str] = None


class CustomerOut(CustomerBase):
    id: int
    organization_id: int
    owner_name: Optional[str] = None
    deals_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
