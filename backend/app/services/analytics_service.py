from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Optional
from sqlalchemy.orm import Session

from app.models.crm import Customer, Deal, Lead
from app.models.user import User
from app.models.workflow import Activity, Task
from app.schemas.analytics import (
    ChartPoint,
    DashboardAnalytics,
    KPIStats,
    RecentActivityItem,
    RepPerformance,
)
from app.schemas.deal import DEAL_STAGES


def _resolve_date_range(
    range_key: str,
    start_date: Optional[datetime],
    end_date: Optional[datetime],
) -> tuple[datetime, datetime]:
    now = datetime.now(timezone.utc)
    if range_key == "today":
        start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        return start, now
    if range_key == "7d":
        return now - timedelta(days=7), now
    if range_key == "30d":
        return now - timedelta(days=30), now
    if range_key == "90d":
        return now - timedelta(days=90), now
    if range_key == "custom" and start_date and end_date:
        return start_date, end_date
    return now - timedelta(days=30), now


def _ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def build_dashboard_analytics(
    db: Session,
    organization_id: int,
    range_key: str = "30d",
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
) -> DashboardAnalytics:
    now = datetime.now(timezone.utc)
    range_start, range_end = _resolve_date_range(range_key, start_date, end_date)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    today_end = now.replace(hour=23, minute=59, second=59, microsecond=999999)

    customers = db.query(Customer).filter(Customer.organization_id == organization_id).all()
    leads = db.query(Lead).filter(Lead.organization_id == organization_id).all()
    deals = db.query(Deal).filter(Deal.organization_id == organization_id).all()
    tasks = db.query(Task).filter(Task.organization_id == organization_id).all()
    users = db.query(User).filter(User.organization_id == organization_id).all()

    total_customers = len(customers)
    total_leads = len(leads)
    new_leads_this_month = sum(
        1 for l in leads if (_ensure_utc(l.created_at) or now) >= month_start
    )

    active_deals_list = [d for d in deals if d.stage not in ("Won", "Lost")]
    won_deals = [d for d in deals if d.stage == "Won"]
    lost_deals = [d for d in deals if d.stage == "Lost"]

    # Range-filtered revenue & deals
    won_in_range = [
        d for d in won_deals
        if range_start <= (_ensure_utc(d.closed_at or d.updated_at) or now) <= range_end
    ]
    total_revenue = sum(d.value for d in won_in_range)
    weighted_pipeline_value = sum(d.value * (d.probability / 100.0) for d in active_deals_list)

    converted_leads = sum(1 for l in leads if l.status == "Converted")
    conversion_rate = round((converted_leads / total_leads * 100.0), 1) if total_leads > 0 else 0.0

    pending_follow_ups = sum(
        1 for t in tasks if not t.is_completed and t.task_type == "Follow-up"
    )
    tasks_due_today = sum(
        1
        for t in tasks
        if not t.is_completed
        and t.due_date is not None
        and now.replace(hour=0, minute=0, second=0, microsecond=0)
        <= (_ensure_utc(t.due_date) or now)
        <= today_end
    )
    overdue_tasks = sum(
        1
        for t in tasks
        if not t.is_completed and t.due_date is not None and (_ensure_utc(t.due_date) or now) < now
    )

    # Monthly revenue (last 6 months)
    monthly_rev_map: dict[str, float] = defaultdict(float)
    monthly_cust_map: dict[str, int] = defaultdict(int)
    month_labels: list[str] = []
    for i in range(5, -1, -1):
        m_dt = (now.replace(day=1) - timedelta(days=i * 28)).replace(day=1)
        label = m_dt.strftime("%b %Y")
        if label not in month_labels:
            month_labels.append(label)

    for d in won_deals:
        dt = _ensure_utc(d.closed_at or d.updated_at) or now
        monthly_rev_map[dt.strftime("%b %Y")] += d.value

    for c in customers:
        dt = _ensure_utc(c.created_at) or now
        monthly_cust_map[dt.strftime("%b %Y")] += 1

    monthly_revenue = [
        ChartPoint(label=lbl, value=round(monthly_rev_map.get(lbl, 0.0), 2))
        for lbl in month_labels
    ]
    customer_growth = [
        ChartPoint(label=lbl, value=float(monthly_cust_map.get(lbl, 0)), count=monthly_cust_map.get(lbl, 0))
        for lbl in month_labels
    ]

    # Lead funnel
    funnel_stages = ["New", "Contacted", "Qualified", "Converted"]
    lead_funnel = [
        ChartPoint(
            label=st,
            value=float(sum(1 for l in leads if l.status == st)),
            count=sum(1 for l in leads if l.status == st),
        )
        for st in funnel_stages
    ]

    # Deals by stage
    deals_by_stage = [
        ChartPoint(
            label=st,
            value=round(sum(d.value for d in deals if d.stage == st), 2),
            count=sum(1 for d in deals if d.stage == st),
        )
        for st in DEAL_STAGES
    ]

    # Lead sources
    source_counts: dict[str, int] = defaultdict(int)
    for l in leads:
        source_counts[l.source or "Other"] += 1
    lead_sources = [
        ChartPoint(label=src, value=float(cnt), count=cnt)
        for src, cnt in sorted(source_counts.items(), key=lambda x: x[1], reverse=True)
    ]

    # Win/Loss
    win_loss = [
        ChartPoint(label="Won", value=round(sum(d.value for d in won_deals), 2), count=len(won_deals)),
        ChartPoint(label="Lost", value=round(sum(d.value for d in lost_deals), 2), count=len(lost_deals)),
        ChartPoint(label="Active", value=round(sum(d.value for d in active_deals_list), 2), count=len(active_deals_list)),
    ]

    # Rep performance
    rep_performance: list[RepPerformance] = []
    for u in users:
        u_won = [d for d in won_deals if d.owner_id == u.id]
        u_active = [d for d in active_deals_list if d.owner_id == u.id]
        u_leads = [l for l in leads if l.owner_id == u.id]
        rep_performance.append(
            RepPerformance(
                user_id=u.id,
                name=u.full_name,
                deals_won=len(u_won),
                revenue=round(sum(d.value for d in u_won), 2),
                active_deals=len(u_active),
                leads_count=len(u_leads),
            )
        )

    # Recent activities
    recent_acts = (
        db.query(Activity)
        .filter(Activity.organization_id == organization_id)
        .order_by(Activity.created_at.desc())
        .limit(12)
        .all()
    )
    user_lookup = {u.id: u.full_name for u in users}
    recent_activities = [
        RecentActivityItem(
            id=a.id,
            entity_type=a.entity_type,
            entity_id=a.entity_id,
            activity_type=a.activity_type,
            subject=a.subject,
            description=a.description,
            user_name=user_lookup.get(a.user_id) if a.user_id else "System",
            created_at=a.created_at.isoformat(),
        )
        for a in recent_acts
    ]

    return DashboardAnalytics(
        kpis=KPIStats(
            total_customers=total_customers,
            total_leads=total_leads,
            new_leads_this_month=new_leads_this_month,
            active_deals=len(active_deals_list),
            total_revenue=round(total_revenue, 2),
            weighted_pipeline_value=round(weighted_pipeline_value, 2),
            conversion_rate=conversion_rate,
            pending_follow_ups=pending_follow_ups,
            tasks_due_today=tasks_due_today,
            overdue_tasks=overdue_tasks,
        ),
        monthly_revenue=monthly_revenue,
        lead_funnel=lead_funnel,
        deals_by_stage=deals_by_stage,
        customer_growth=customer_growth,
        rep_performance=rep_performance,
        recent_activities=recent_activities,
        lead_sources=lead_sources,
        win_loss=win_loss,
    )
