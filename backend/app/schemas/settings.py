from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class OrganizationUpdate(BaseModel):
    name: Optional[str] = None
    industry: Optional[str] = None
    website: Optional[str] = None
    timezone: Optional[str] = None
    currency: Optional[str] = None


class OrganizationOut(BaseModel):
    id: int
    name: str
    slug: str
    industry: Optional[str] = None
    website: Optional[str] = None
    timezone: str
    currency: str

    model_config = {"from_attributes": True}


class IntegrationStatusOut(BaseModel):
    smtp_configured: bool
    smtp_host: Optional[str] = None
    smtp_from: Optional[str] = None
    ai_configured: bool
    ai_model: Optional[str] = None
    ai_base_url: Optional[str] = None


class NotificationOut(BaseModel):
    id: int
    title: str
    message: str
    category: str
    link: Optional[str] = None
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AuditLogOut(BaseModel):
    id: int
    user_id: Optional[int] = None
    action: str
    resource_type: str
    resource_id: Optional[int] = None
    details: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}
