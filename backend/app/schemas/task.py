from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class TaskBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    task_type: str = Field(default="Follow-up", max_length=40)
    priority: str = Field(default="Medium", max_length=30)
    due_date: Optional[datetime] = None
    assigned_to_id: Optional[int] = None
    lead_id: Optional[int] = None
    customer_id: Optional[int] = None
    deal_id: Optional[int] = None


class TaskCreate(TaskBase):
    pass


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = None
    task_type: Optional[str] = None
    priority: Optional[str] = None
    due_date: Optional[datetime] = None
    assigned_to_id: Optional[int] = None
    lead_id: Optional[int] = None
    customer_id: Optional[int] = None
    deal_id: Optional[int] = None
    is_completed: Optional[bool] = None


class TaskOut(TaskBase):
    id: int
    organization_id: int
    created_by_id: Optional[int] = None
    assigned_to_name: Optional[str] = None
    is_completed: bool
    completed_at: Optional[datetime] = None
    is_overdue: bool = False
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
