import json

import httpx
import pytest

from app.core.config import get_settings
from app.services import ai_service

GOOD = {"text": "What is 2 + 2?", "options": ["4", "3", "5", "6"], "correct_index": 0, "explanation": "2 + 2 = 4."}


@pytest.fixture
def topic(admin, instructor):
    body = {"code": "PY1", "title": "Python", "instructor_id": instructor.id}
    course = admin.post("/admin/courses", json=body).json()
    return instructor.post(f"/instructor/courses/{course['id']}/topics", json={"name": "Python Loops"}).json()


def fake_gemini(monkeypatch, reply_text=None, status=200):
    """Pretend to be Gemini, so tests are fast and need no key."""
    monkeypatch.setattr(get_settings(), "gemini_api_key", "fake-key")
    calls = []

    def post(url, **kwargs):
        calls.append((url, kwargs))
        body = {"candidates": [{"content": {"parts": [{"text": reply_text}]}}]}
        return httpx.Response(status, json=body)

    monkeypatch.setattr(ai_service.httpx, "post", post)
    return calls


def generate(instructor, topic, count=3, **extra):
    body = {"topic_id": topic["id"], "difficulty": "easy", "count": count, **extra}
    return instructor.post("/instructor/questions/generate", json=body)


def test_without_a_key_demo_questions_are_clearly_labelled(instructor, topic):
    data = generate(instructor, topic).json()
    assert data["source"] == "demo_bank"
    assert "not AI output" in data["notice"]
    assert len(data["questions"]) == 3
    for question in data["questions"]:
        assert question["status"] == "draft"
        assert question["source"] == "demo_bank"
        assert len(question["options"]) == 4
        assert sum(option["is_correct"] for option in question["options"]) == 1


def test_unknown_topic_without_ai_gives_a_friendly_error(instructor, topic):
    instructor.patch(f"/instructor/topics/{topic['id']}", json={"name": "Quantum Baking"})
    response = generate(instructor, topic)
    assert response.status_code == 503
    assert "Quantum Baking" in response.json()["detail"]


def test_gemini_reply_is_validated_before_saving(monkeypatch, instructor, topic):
    bad = [
        {**GOOD, "text": "Only three options?", "options": ["a", "b", "c"]},
        {**GOOD, "text": "Repeated options?", "options": ["a", "A", "b", "c"]},
        {**GOOD, "text": "Wrong answer index?", "correct_index": 7},
        "nonsense",
    ]
    calls = fake_gemini(monkeypatch, json.dumps({"questions": [GOOD, *bad]}))
    data = generate(instructor, topic, count=5).json()
    assert data["source"] == "gemini"
    assert [question["text"] for question in data["questions"]] == [GOOD["text"]]
    assert data["questions"][0]["status"] == "draft"
    url, request = calls[0]
    assert "fake-key" not in url and request["headers"]["x-goog-api-key"] == "fake-key"


@pytest.mark.parametrize("reply, status", [("not json", 200), ("[]", 200), ('{"questions": 5}', 200), ("", 429), ("", 500)])
def test_ai_failures_fall_back_honestly(monkeypatch, instructor, topic, reply, status):
    calls = fake_gemini(monkeypatch, reply, status)
    refused = generate(instructor, topic)
    assert refused.status_code == 503  # stored questions are never used without asking
    assert instructor.get("/instructor/questions").json() == []
    calls.clear()
    data = generate(instructor, topic, allow_demo=True).json()
    assert data["source"] == "demo_bank"
    assert "not AI output" in data["notice"]
    # The main model and two backups. The main model gets a second chance, unless its quota is used up.
    assert len(calls) == (3 if status == 429 else 4)


def test_material_text_is_sent_to_the_ai(monkeypatch, instructor, topic):
    form = {"topic_id": topic["id"], "title": "Notes", "kind": "note", "text_content": "Loops repeat work."}
    material = instructor.post("/instructor/materials", data=form).json()
    calls = fake_gemini(monkeypatch, json.dumps({"questions": [GOOD]}))
    generate(instructor, topic, material_id=material["id"])
    assert "Loops repeat work." in calls[0][1]["json"]["contents"][0]["parts"][0]["text"]


def test_typed_instructions_reach_the_ai(monkeypatch, instructor, topic):
    calls = fake_gemini(monkeypatch, json.dumps({"questions": [GOOD]}))
    generate(instructor, topic, instructions="Use cricket examples.")
    assert "Use cricket examples." in calls[0][1]["json"]["contents"][0]["parts"][0]["text"]


def test_the_ai_is_told_which_questions_already_exist(monkeypatch, instructor, topic):
    calls = fake_gemini(monkeypatch, json.dumps({"questions": [GOOD]}))
    generate(instructor, topic)
    generate(instructor, topic)
    prompts = [request["json"]["contents"][0]["parts"][0]["text"] for _, request in calls]
    assert GOOD["text"] not in prompts[0]
    assert GOOD["text"] in prompts[1]


def test_edit_and_approve_workflow(instructor, topic):
    question = generate(instructor, topic, count=1).json()["questions"][0]
    approve = {"question_ids": [question["id"]], "status": "approved"}
    assert instructor.post("/instructor/questions/status", json=approve).status_code == 200

    # Moving the correct answer also exercises the one-correct-option rule.
    body = {**GOOD, "correct_index": 3, "topic_id": topic["id"], "difficulty": "hard"}
    edited = instructor.put(f"/instructor/questions/{question['id']}", json=body).json()
    assert edited["status"] == "draft"  # an edit needs a new approval
    assert [option["is_correct"] for option in edited["options"]] == [False, False, False, True]
    assert len(instructor.get("/instructor/questions", params={"difficulty": "hard"}).json()) == 1


def test_other_instructors_cannot_see_or_approve(instructor, topic, make_user):
    question = generate(instructor, topic, count=1).json()["questions"][0]
    outsider = make_user("instructor")
    assert outsider.get("/instructor/questions").json() == []
    approve = {"question_ids": [question["id"]], "status": "approved"}
    assert outsider.post("/instructor/questions/status", json=approve).status_code == 404


def test_generation_is_rate_limited(instructor, topic):
    codes = [generate(instructor, topic, count=1).status_code for _ in range(31)]
    assert codes[29] == 201 and codes[30] == 429
