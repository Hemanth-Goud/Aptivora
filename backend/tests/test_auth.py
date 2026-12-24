import pytest

from tests.conftest import PASSWORD

NEW_USER = {"full_name": "New Person", "email": "New@Test.com", "password": "Secret@123"}


def test_register_then_login(client):
    response = client.post("/api/auth/register", json=NEW_USER)
    assert response.status_code == 201
    assert response.json()["user"]["role"] == "student"
    assert "password" not in response.text

    login = client.post("/api/auth/login", json={"email": "new@test.com", "password": "Secret@123"})
    assert login.status_code == 200


def test_register_cannot_choose_a_role(client):
    response = client.post("/api/auth/register", json={**NEW_USER, "role": "admin"})
    assert response.json()["user"]["role"] == "student"


def test_register_rejects_duplicates_and_weak_passwords(client):
    client.post("/api/auth/register", json=NEW_USER)
    assert client.post("/api/auth/register", json=NEW_USER).status_code == 409
    for weak in ("short1", "onlyletters", "12345678", "a1" * 40):
        bad = {**NEW_USER, "email": "other@test.com", "password": weak}
        assert client.post("/api/auth/register", json=bad).status_code == 422


def test_wrong_password_is_rejected_and_then_limited(client, student):
    wrong = {"email": student.email, "password": "wrong"}
    for _ in range(10):
        assert client.post("/api/auth/login", json=wrong).status_code == 401
    assert client.post("/api/auth/login", json=wrong).status_code == 429


def test_logout_blocks_the_token(student):
    assert student.get("/auth/me").status_code == 200
    assert student.post("/auth/logout").status_code == 200
    assert student.get("/auth/me").status_code == 401


def test_changing_password_ends_old_sessions(student):
    body = {"current_password": PASSWORD, "new_password": "Changed@456"}
    assert student.post("/auth/change-password", json=body).status_code == 200
    assert student.get("/auth/me").status_code == 401


def test_demo_account_password_is_protected(make_user):
    demo = make_user("student", is_demo=True)
    body = {"current_password": PASSWORD, "new_password": "Changed@456"}
    assert demo.post("/auth/change-password", json=body).status_code == 403


def test_missing_or_fake_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer fake"}).status_code == 401


def test_deactivated_user_loses_access_immediately(admin, student, client):
    assert admin.patch(f"/admin/users/{student.id}", json={"is_active": False}).status_code == 200
    assert student.get("/auth/me").status_code == 401
    login = client.post("/api/auth/login", json={"email": student.email, "password": PASSWORD})
    assert login.status_code == 403


@pytest.mark.parametrize(
    "path, allowed_role",
    [("/admin/dashboard", "admin"), ("/instructor/dashboard", "instructor"), ("/student/dashboard", "student")],
)
def test_each_role_can_open_only_its_own_dashboard(path, allowed_role, make_user):
    for role in ("admin", "instructor", "student"):
        expected = 200 if role == allowed_role else 403
        assert make_user(role).get(path).status_code == expected
