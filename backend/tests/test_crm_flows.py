from tests.conftest import register_and_login


def test_end_to_end_crm_journey(client):
    auth = register_and_login(client, "journey@nexus.io", "Nexus Journey Org")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    # 1. Create a lead
    lead_res = client.post(
        "/api/leads",
        headers=headers,
        json={
            "first_name": "Jane",
            "last_name": "Doe",
            "email": "jane@enterprise.com",
            "company": "Enterprise Inc",
            "job_title": "VP Sales",
            "source": "LinkedIn",
            "status": "Qualified",
            "priority": "High",
            "estimated_value": 45000,
        },
    )
    assert lead_res.status_code == 201
    lead_id = lead_res.json()["id"]

    # 2. Convert lead to customer + deal
    conv_res = client.post(
        f"/api/leads/{lead_id}/convert",
        headers=headers,
        json={"create_deal": True, "deal_name": "Enterprise Annual", "deal_value": 45000},
    )
    assert conv_res.status_code == 200
    customer_id = conv_res.json()["customer_id"]
    deal_id = conv_res.json()["deal_id"]
    assert customer_id and deal_id

    # 3. Move deal through pipeline to Won
    stage_res = client.patch(
        f"/api/deals/{deal_id}/stage",
        headers=headers,
        json={"stage": "Won"},
    )
    assert stage_res.status_code == 200
    assert stage_res.json()["stage"] == "Won"
    assert stage_res.json()["probability"] == 100

    # 4. Create and complete a task
    task_res = client.post(
        "/api/tasks",
        headers=headers,
        json={
            "title": "Send onboarding welcome packet",
            "task_type": "Follow-up",
            "priority": "High",
            "customer_id": customer_id,
        },
    )
    assert task_res.status_code == 201
    task_id = task_res.json()["id"]

    comp_res = client.patch(f"/api/tasks/{task_id}/complete", headers=headers)
    assert comp_res.status_code == 200
    assert comp_res.json()["is_completed"] is True

    # 5. Verify dashboard metrics reflect real DB records
    dash_res = client.get("/api/analytics/dashboard?range_key=30d", headers=headers)
    assert dash_res.status_code == 200
    kpis = dash_res.json()["kpis"]
    assert kpis["total_customers"] >= 1
    assert kpis["total_leads"] >= 1
    assert kpis["total_revenue"] >= 45000
    assert kpis["conversion_rate"] > 0
