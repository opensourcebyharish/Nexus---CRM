from typing import List, Optional
from pydantic import BaseModel


class KPIStats(BaseModel):
    total_customers: int
    total_leads: int
    new_leads_this_month: int
    active_deals: int
    total_revenue: float
    weighted_pipeline_value: float
    conversion_rate: float
    pending_follow_ups: int
    tasks_due_today: int
    overdue_tasks: int


class ChartPoint(BaseModel):
    label: str
    value: float
    count: Optional[int] = None
    secondary_value: Optional[float] = None


class RepPerformance(BaseModel):
    user_id: int
    name: str
    deals_won: int
    revenue: float
    active_deals: int
    leads_count: int


class RecentActivityItem(BaseModel):
    id: int
    entity_type: str
    entity_id: int
    activity_type: str
    subject: str
    description: Optional[str] = None
    user_name: Optional[str] = None
    created_at: str


class DashboardAnalytics(BaseModel):
    kpis: KPIStats
    monthly_revenue: List[ChartPoint]
    lead_funnel: List[ChartPoint]
    deals_by_stage: List[ChartPoint]
    customer_growth: List[ChartPoint]
    rep_performance: List[RepPerformance]
    recent_activities: List[RecentActivityItem]
    lead_sources: List[ChartPoint]
    win_loss: List[ChartPoint]
