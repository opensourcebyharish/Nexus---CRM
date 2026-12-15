from tests.conftest import register_and_login


def test_ai_boundaries_and_lead_scoring(client):
    auth = register_and_login(client, "ai@nexus.io", "AI Test Org")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    lead_res = client.post(
        "/api/leads",
        headers=headers,
        json={
            "first_name": "Elena",
            "last_name": "Vance",
            "email": "elena@quantum.ai",
            "company": "Quantum AI",
            "job_title": "CTO",
            "priority": "Urgent",
            "status": "Qualified",
            "estimated_value": 60000,
        },
    )
    lead_id = lead_res.json()["id"]

    # Lead score works deterministically even without LLM_API_KEY
    score_res = client.post("/api/ai/lead-score", headers=headers, json={"lead_id": lead_id})
    assert score_res.status_code == 200
    assert score_res.json()["score"] >= 60
    assert len(score_res.json()["factors"]) > 0

    # Natural language assistant returns real DB metrics
    ai_res = client.post(
        "/api/ai/assistant",
        headers=headers,
        json={"question": "How many new leads did we receive this month?"},
    )
    assert ai_res.status_code == 200
    assert ai_res.json()["data_points"]["new_leads_this_month"] >= 1

    # Email send boundary reports not configured when SMTP is unset
    email_res = client.post(
        "/api/email/send",
        headers=headers,
        json={"to_email": "elena@quantum.ai", "subject": "Hello", "body": "Test"},
    )
    assert email_res.status_code == 200
    assert email_res.json()["configured"] is False
    assert email_res.json()["sent"] is False
