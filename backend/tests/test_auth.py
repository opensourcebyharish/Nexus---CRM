from tests.conftest import register_and_login


def test_register_login_refresh_and_me(client):
    reg = register_and_login(client, "alpha@acme.io", "Acme Corp")
    assert reg["access_token"]
    assert reg["refresh_token"]
    assert reg["user"]["role_name"] == "Super Admin"

    # Login
    login_res = client.post(
        "/api/auth/login",
        json={"email": "alpha@acme.io", "password": "StrongPass123!"},
    )
    assert login_res.status_code == 200
    tokens = login_res.json()

    # /me
    me_res = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "alpha@acme.io"

    # Refresh
    ref_res = client.post(
        "/api/auth/refresh",
        json={"refresh_token": tokens["refresh_token"]},
    )
    assert ref_res.status_code == 200
    assert ref_res.json()["access_token"]


def test_invalid_login_rejected(client):
    res = client.post(
        "/api/auth/login",
        json={"email": "nonexistent@acme.io", "password": "WrongPassword1!"},
    )
    assert res.status_code == 401


def test_protected_endpoint_requires_auth(client):
    res = client.get("/api/leads")
    assert res.status_code == 401
