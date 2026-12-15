import csv
import io
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_permission
from app.models.user import User
from app.schemas.analytics import DashboardAnalytics
from app.services.analytics_service import build_dashboard_analytics

router = APIRouter(prefix="/analytics", tags=["Analytics & Reports"])


@router.get("/dashboard", response_model=DashboardAnalytics)
def get_dashboard_analytics(
    range_key: str = Query("30d", pattern="^(today|7d|30d|90d|custom)$"),
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    current_user: User = Depends(require_permission("analytics:read")),
    db: Session = Depends(get_db),
):
    return build_dashboard_analytics(
        db,
        organization_id=current_user.organization_id,
        range_key=range_key,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/export-csv")
def export_analytics_csv(
    range_key: str = Query("30d"),
    current_user: User = Depends(require_permission("analytics:read")),
    db: Session = Depends(get_db),
):
    data = build_dashboard_analytics(db, organization_id=current_user.organization_id, range_key=range_key)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Section", "Metric / Label", "Value", "Count"])
    writer.writerow(["KPI", "Total Customers", data.kpis.total_customers, ""])
    writer.writerow(["KPI", "Total Leads", data.kpis.total_leads, ""])
    writer.writerow(["KPI", "Active Deals", data.kpis.active_deals, ""])
    writer.writerow(["KPI", "Total Revenue", data.kpis.total_revenue, ""])
    writer.writerow(["KPI", "Weighted Pipeline", data.kpis.weighted_pipeline_value, ""])
    writer.writerow(["KPI", "Conversion Rate (%)", data.kpis.conversion_rate, ""])
    for pt in data.deals_by_stage:
        writer.writerow(["Deal Stage", pt.label, pt.value, pt.count or 0])
    for rep in data.rep_performance:
        writer.writerow(["Rep Performance", rep.name, rep.revenue, rep.deals_won])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=nexus_analytics_report.csv"},
    )
