from datetime import datetime, timezone
from typing import Optional
import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.crm import Customer, Deal, Lead
from app.models.user import User
from app.models.workflow import Activity, Task
from app.schemas.ai import (
    AIAssistantResponse,
    CustomerSummaryResponse,
    GenerateEmailResponse,
    LeadScoreFactor,
    LeadScoreResponse,
)


async def _call_llm(system_prompt: str, user_prompt: str) -> Optional[str]:
    if not settings.is_ai_configured:
        return None
    url = f"{settings.LLM_BASE_URL.rstrip('/')}/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.LLM_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": settings.LLM_MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.3,
    }
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"]
    except Exception:
        return None


async def score_lead(db: Session, lead: Lead) -> LeadScoreResponse:
    factors: list[LeadScoreFactor] = []
    score = 0

    if lead.estimated_value >= 50000:
        factors.append(LeadScoreFactor(factor="Deal Value", points=25, reason="High estimated deal value ($50k+)"))
        score += 25
    elif lead.estimated_value >= 10000:
        factors.append(LeadScoreFactor(factor="Deal Value", points=15, reason="Solid estimated deal value ($10k+)"))
        score += 15
    elif lead.estimated_value > 0:
        factors.append(LeadScoreFactor(factor="Deal Value", points=8, reason="Estimated deal value provided"))
        score += 8

    status_points = {"Qualified": 25, "Contacted": 15, "New": 10, "Converted": 30, "Unqualified": 0}
    sp = status_points.get(lead.status, 5)
    factors.append(LeadScoreFactor(factor="Pipeline Status", points=sp, reason=f"Current status is {lead.status}"))
    score += sp

    priority_points = {"Urgent": 15, "High": 12, "Medium": 8, "Low": 3}
    pp = priority_points.get(lead.priority, 5)
    factors.append(LeadScoreFactor(factor="Priority", points=pp, reason=f"Priority marked as {lead.priority}"))
    score += pp

    completeness = 0
    missing: list[str] = []
    for field_label, val in [
        ("Phone", lead.phone),
        ("Company", lead.company),
        ("Job Title", lead.job_title),
        ("Industry", lead.industry),
    ]:
        if val:
            completeness += 5
        else:
            missing.append(field_label)
    if completeness > 0:
        factors.append(LeadScoreFactor(factor="Profile Completeness", points=completeness, reason="Key contact and firmographic fields populated"))
        score += completeness

    activities_count = (
        db.query(Activity)
        .filter(
            Activity.organization_id == lead.organization_id,
            Activity.entity_type == "lead",
            Activity.entity_id == lead.id,
        )
        .count()
    )
    if activities_count >= 3:
        factors.append(LeadScoreFactor(factor="Engagement", points=15, reason=f"{activities_count} recorded CRM interactions"))
        score += 15
    elif activities_count > 0:
        factors.append(LeadScoreFactor(factor="Engagement", points=8, reason=f"{activities_count} recorded CRM interaction(s)"))
        score += 8
    else:
        missing.append("Initial Outreach Activity")

    score = min(100, max(0, score))
    tier = "Hot" if score >= 75 else ("Warm" if score >= 45 else "Cold")

    suggested_actions = []
    if lead.status == "New":
        suggested_actions.append("Schedule an introductory discovery call within 24 hours.")
    if missing:
        suggested_actions.append(f"Enrich missing profile details: {', '.join(missing[:3])}.")
    if lead.status == "Qualified":
        suggested_actions.append("Convert lead to a Customer & Deal to advance through the pipeline.")
    if not suggested_actions:
        suggested_actions.append("Send a tailored follow-up email with a proposed next meeting time.")

    base_summary = (
        f"{lead.first_name} {lead.last_name} ({lead.company or 'No company listed'}) "
        f"scored {score}/100 ({tier}). Status: {lead.status}, Estimated Value: ${lead.estimated_value:,.0f}."
    )
    ai_powered = False
    if settings.is_ai_configured:
        llm_text = await _call_llm(
            "You are a concise B2B sales analyst. Summarize this lead in 2 sentences using only provided facts.",
            f"Lead: {lead.first_name} {lead.last_name}, Title: {lead.job_title}, Company: {lead.company}, "
            f"Status: {lead.status}, Value: ${lead.estimated_value}, Score: {score}/100, Missing: {missing}.",
        )
        if llm_text:
            base_summary = llm_text.strip()
            ai_powered = True

    return LeadScoreResponse(
        lead_id=lead.id,
        score=score,
        tier=tier,
        factors=factors,
        summary=base_summary,
        missing_fields=missing,
        suggested_actions=suggested_actions,
        ai_powered=ai_powered,
    )


async def generate_sales_email(
    db: Session, organization_id: int, entity_type: str, entity_id: int, tone: str, goal: str
) -> GenerateEmailResponse:
    if not settings.is_ai_configured:
        return GenerateEmailResponse(
            configured=False,
            subject=None,
            body=None,
            message="AI integration is not configured. Set LLM_API_KEY in your environment to generate AI-powered emails.",
        )

    context_str = ""
    if entity_type == "lead":
        lead = db.query(Lead).filter(Lead.id == entity_id, Lead.organization_id == organization_id).first()
        if not lead:
            return GenerateEmailResponse(configured=True, message="Lead not found.")
        context_str = f"Lead: {lead.first_name} {lead.last_name}, Company: {lead.company}, Title: {lead.job_title}, Status: {lead.status}, Notes: {lead.notes}"
    elif entity_type == "customer":
        cust = db.query(Customer).filter(Customer.id == entity_id, Customer.organization_id == organization_id).first()
        if not cust:
            return GenerateEmailResponse(configured=True, message="Customer not found.")
        context_str = f"Customer: {cust.name}, Company: {cust.company}, Industry: {cust.industry}, Segment: {cust.segment}, Notes: {cust.notes}"
    elif entity_type == "deal":
        deal = db.query(Deal).filter(Deal.id == entity_id, Deal.organization_id == organization_id).first()
        if not deal:
            return GenerateEmailResponse(configured=True, message="Deal not found.")
        context_str = f"Deal: {deal.name}, Stage: {deal.stage}, Value: ${deal.value:,.2f}, Description: {deal.description}"

    prompt = (
        f"Write a {tone} sales email with the goal: {goal}.\n"
        f"Context:\n{context_str}\n\n"
        "Return format:\nSUBJECT: <subject line>\nBODY:\n<email body>"
    )
    llm_resp = await _call_llm(
        "You are an expert B2B sales copywriter. Use only the facts provided.", prompt
    )
    if not llm_resp:
        return GenerateEmailResponse(
            configured=True,
            message="LLM request failed. Verify LLM_API_KEY, LLM_BASE_URL, and LLM_MODEL.",
        )

    subject = "Following up"
    body = llm_resp.strip()
    if "SUBJECT:" in llm_resp and "BODY:" in llm_resp:
        parts = llm_resp.split("BODY:", 1)
        subject = parts[0].replace("SUBJECT:", "").strip()
        body = parts[1].strip()

    return GenerateEmailResponse(
        configured=True,
        subject=subject,
        body=body,
        message="Email generated successfully.",
    )


async def summarize_customer(db: Session, customer: Customer) -> CustomerSummaryResponse:
    deals = db.query(Deal).filter(Deal.customer_id == customer.id, Deal.organization_id == customer.organization_id).all()
    acts = (
        db.query(Activity)
        .filter(
            Activity.organization_id == customer.organization_id,
            Activity.entity_type == "customer",
            Activity.entity_id == customer.id,
        )
        .order_by(Activity.created_at.desc())
        .limit(10)
        .all()
    )
    highlights = [
        f"Total deals: {len(deals)} (Won value: ${sum(d.value for d in deals if d.stage == 'Won'):,.2f})",
        f"Lifetime value: ${customer.lifetime_value:,.2f} | Segment: {customer.segment}",
        f"Recent recorded interactions: {len(acts)}",
    ]
    next_step = "Schedule a quarterly business review or check-in."

    if not settings.is_ai_configured:
        return CustomerSummaryResponse(
            configured=False,
            summary=(
                f"AI LLM is not configured (set LLM_API_KEY to enable narrative summaries). "
                f"Factual summary for {customer.name} ({customer.company}): {len(deals)} deal(s), "
                f"${customer.lifetime_value:,.2f} lifetime value, {len(acts)} recent activity logs."
            ),
            highlights=highlights,
            recommended_next_step=next_step,
        )

    act_text = "; ".join(f"{a.activity_type}: {a.subject}" for a in acts) or "None"
    llm_text = await _call_llm(
        "Summarize this CRM customer history in 3 concise sentences using only provided facts.",
        f"Customer: {customer.name} at {customer.company}, Type: {customer.customer_type}, "
        f"LTV: ${customer.lifetime_value}, Deals: {len(deals)}, Recent activities: {act_text}.",
    )
    return CustomerSummaryResponse(
        configured=True,
        summary=llm_text or highlights[0],
        highlights=highlights,
        recommended_next_step=next_step,
    )


async def ask_crm_assistant(
    db: Session, user: User, question: str
) -> AIAssistantResponse:
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    org_id = user.organization_id

    leads = db.query(Lead).filter(Lead.organization_id == org_id).all()
    deals = db.query(Deal).filter(Deal.organization_id == org_id).all()
    tasks = db.query(Task).filter(Task.organization_id == org_id).all()
    customers = db.query(Customer).filter(Customer.organization_id == org_id).all()

    new_leads_month = [
        l for l in leads
        if (l.created_at.replace(tzinfo=timezone.utc) if l.created_at.tzinfo is None else l.created_at) >= month_start
    ]
    active_deals = [d for d in deals if d.stage not in ("Won", "Lost")]
    top_deals = sorted(active_deals, key=lambda d: (d.probability, d.value), reverse=True)[:5]
    overdue_user_tasks = [
        t for t in tasks
        if not t.is_completed
        and t.assigned_to_id == user.id
        and t.due_date is not None
        and (t.due_date.replace(tzinfo=timezone.utc) if t.due_date.tzinfo is None else t.due_date) < now
    ]
    active_pipeline_val = sum(d.value for d in active_deals)
    weighted_val = sum(d.value * (d.probability / 100.0) for d in active_deals)

    data_points = {
        "total_customers": len(customers),
        "total_leads": len(leads),
        "new_leads_this_month": len(new_leads_month),
        "active_deals_count": len(active_deals),
        "active_pipeline_value": round(active_pipeline_val, 2),
        "weighted_pipeline_value": round(weighted_val, 2),
        "my_overdue_tasks_count": len(overdue_user_tasks),
        "top_likely_deals": [
            {"id": d.id, "name": d.name, "stage": d.stage, "probability": d.probability, "value": d.value}
            for d in top_deals
        ],
    }

    q_lower = question.lower()
    if "new lead" in q_lower or "this month" in q_lower:
        deterministic_answer = f"You received {len(new_leads_month)} new lead(s) this month out of {len(leads)} total leads in your organization."
    elif "likely to close" in q_lower or "top deal" in q_lower:
        if top_deals:
            names = ", ".join(f"{d.name} ({d.probability}%, ${d.value:,.0f})" for d in top_deals[:3])
            deterministic_answer = f"Top active deals most likely to close: {names}."
        else:
            deterministic_answer = "There are currently no active deals in the pipeline."
    elif "pipeline value" in q_lower or "total active" in q_lower:
        deterministic_answer = f"Total active pipeline value is ${active_pipeline_val:,.2f} (weighted: ${weighted_val:,.2f}) across {len(active_deals)} active deal(s)."
    elif "overdue" in q_lower or "task" in q_lower:
        if overdue_user_tasks:
            titles = ", ".join(t.title for t in overdue_user_tasks[:5])
            deterministic_answer = f"You have {len(overdue_user_tasks)} overdue task(s): {titles}."
        else:
            deterministic_answer = "You have 0 overdue tasks."
    else:
        deterministic_answer = (
            f"Organization snapshot: {len(customers)} customers, {len(leads)} leads ({len(new_leads_month)} new this month), "
            f"{len(active_deals)} active deals (${active_pipeline_val:,.2f} total, ${weighted_val:,.2f} weighted), "
            f"and {len(overdue_user_tasks)} overdue tasks assigned to you."
        )

    if settings.is_ai_configured:
        llm_answer = await _call_llm(
            "You are Nexus AI, a CRM assistant. Answer the user's question strictly using the verified CRM JSON metrics provided. Never invent records or numbers.",
            f"Question: {question}\nVerified CRM Metrics: {data_points}",
        )
        if llm_answer:
            return AIAssistantResponse(
                configured=True,
                answer=llm_answer.strip(),
                data_points=data_points,
                suggested_followups=[
                    "Which deals are most likely to close?",
                    "Show my overdue tasks",
                    "What is our total active pipeline value?",
                ],
            )

    return AIAssistantResponse(
        configured=False,
        answer=f"{deterministic_answer} (Note: Set LLM_API_KEY to enable full conversational AI responses.)",
        data_points=data_points,
        suggested_followups=[
            "How many new leads did we receive this month?",
            "Which deals are most likely to close?",
            "What is our total active pipeline value?",
            "Show my overdue tasks",
        ],
    )
