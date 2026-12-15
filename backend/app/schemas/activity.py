from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class ActivityCreate(BaseModel):
    entity_type: str = Field(..., pattern="^(lead|customer|deal|task)$")
    entity_id: int
    activity_type: str = Field(..., max_length=50)
    subject: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None


class ActivityOut(BaseModel):
    id: int
    organization_id: int
    user_id: Optional[int] = None
    user_name: Optional[str] = None
    entity_type: str
    entity_id: int
    activity_type: str
    subject: str
    description: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class NoteCreate(BaseModel):
    entity_type: str = Field(..., pattern="^(lead|customer|deal)$")
    entity_id: int
    content: str = Field(..., min_length=1)
    attachment_name: Optional[str] = None


class NoteOut(BaseModel):
    id: int
    organization_id: int
    author_id: Optional[int] = None
    author_name: Optional[str] = None
    entity_type: str
    entity_id: int
    content: str
    attachment_name: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class SendEmailRequest(BaseModel):
    to_email: EmailStr
    subject: str = Field(..., min_length=1, max_length=255)
    body: str = Field(..., min_length=1)
    entity_type: Optional[str] = Field(None, pattern="^(lead|customer|deal)$")
    entity_id: Optional[int] = None


class SendEmailResponse(BaseModel):
    sent: bool
    configured: bool
    message: str
