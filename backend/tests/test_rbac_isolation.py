from tests.conftest import register_and_login


def test_organization_isolation_and_rbac(client):
    org_a = register_and_login(client, "admin_a@orga.io", "Org Alpha")
    org_b = register_and_login(client, "admin_b@orgb.io", "Org Beta")

    headers_a = {"Authorization": f"Bearer {org_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {org_b['access_token']}"}

    # Org A creates a lead
    lead_res = client.post(
        "/api/leads",
        headers=headers_a,
        json={
            "first_name": "Secret",
            "last_name": "Prospect",
            "email": "secret@orga.io",
            "company": "Alpha Secret",
        },
    )
    assert lead_res.status_code == 201
    lead_id = lead_res.json()["id"]

    # Org B must NOT see or access Org A's lead
    get_b = client.get(f"/api/leads/{lead_id}", headers=headers_b)
    assert get_b.status_code == 404

    list_b = client.get("/api/leads", headers=headers_b)
    assert list_b.status_code == 200
    assert all(item["id"] != lead_id for item in list_b.json()["items"])

    # Org A creates a Sales Representative user
    rep_create = client.post(
        "/api/users",
        headers=headers_a,
        json={
            "email": "rep@orga.io",
            "password": "RepPassword123!",
            "first_name": "Sales",
            "last_name": "Rep",
            "role_name": "Sales Representative",
        },
    )
    assert rep_create.status_code == 201

    rep_login = client.post(
        "/api/auth/login",
        json={"email": "rep@orga.io", "password": "RepPassword123!"},
    ).json()
    rep_headers = {"Authorization": f"Bearer {rep_login['access_token']}"}

    # Sales Rep cannot delete leads or read audit logs
    del_res = client.delete(f"/api/leads/{lead_id}", headers=rep_headers)
    assert del_res.status_code == 403

    audit_res = client.get("/api/settings/audit-logs", headers=rep_headers)
    assert audit_res.status_code == 403
