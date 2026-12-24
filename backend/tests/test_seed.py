from app.database.demo_content import DEMO_PASSWORDS, PEOPLE
from app.database.seed import seed


def test_demo_data_makes_every_dashboard_useful(client):
    seed()
    seed()  # running it twice must not add copies
    tokens = {}
    for role, _, email in PEOPLE:
        reply = client.post("/api/auth/login", json={"email": email, "password": DEMO_PASSWORDS[role]})
        assert reply.status_code == 200
        tokens[email.split("@")[0]] = {"Authorization": f"Bearer {reply.json()['access_token']}"}

    admin = client.get("/api/admin/dashboard", headers=tokens["admin"]).json()
    assert (admin["student_count"], admin["instructor_count"], admin["course_count"]) == (6, 2, 4)
    student = client.get("/api/student/dashboard", headers=tokens["aarav"]).json()
    assert student["available_count"] == 2
    assert {item["topic_name"] for item in student["recommendations"]} == {"Python Loops", "SQL Joins"}
    assert all(item["materials"] for item in student["recommendations"])
    drafts = client.get("/api/instructor/questions?status=draft", headers=tokens["neha"]).json()
    assert drafts and all(item["source"] == "demo_bank" for item in drafts)
