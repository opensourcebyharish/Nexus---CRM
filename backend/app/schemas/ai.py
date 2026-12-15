from typing import List, Optional
from pydantic import BaseModel, Field


class LeadScoreRequest(BaseModel):
    lead_id: int


class LeadScoreFactor(BaseModel):
    factor: str
    points: int
    reason: str


class LeadScoreResponse(BaseModel):
    lead_id: int
    score: int
    tier: str
    factors: List[LeadScoreFactor]
    summary: str
    missing_fields: List[str]
    suggested_actions: List[str]
    ai_powered: bool


class GenerateEmailRequest(BaseModel):
    entity_type: str = Field(..., pattern="^(lead|customer|deal)$")
    entity_id: int
    tone: str = Field(default="professional")
    goal: str = Field(default="follow-up")


class GenerateEmailResponse(BaseModel):
    configured: bool
    subject: Optional[str] = None
    body: Optional[str] = None
    message: str


class CustomerSummaryRequest(BaseModel):
    customer_id: int


class CustomerSummaryResponse(BaseModel):
    configured: bool
    summary: str
    highlights: List[str]
    recommended_next_step: str


class AIAssistantRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=1000)


class AIAssistantResponse(BaseModel):
    configured: bool
    answer: str
    data_points: dict
    suggested_followups: List[str]
