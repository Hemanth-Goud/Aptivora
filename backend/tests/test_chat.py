"""The AI assistant. Gemini is replaced by a fake, so these tests need no key."""

import httpx
import pytest

from app.core.config import get_settings
from app.core.rate_limit import chat_messages
from app.services import ai_service
from tests.test_assessments import make_assessment, start, world  # noqa: F401


@pytest.fixture
def gemini(monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "fake-key")
    state = {"calls": [], "status": 200}

    def post(url, **kwargs):
        state["calls"].append((url, kwargs))
        body = {"candidates": [{"content": {"parts": [{"text": "A loop repeats work."}]}}]}
        return httpx.Response(state["status"], json=body)

    monkeypatch.setattr(ai_service.httpx, "post", post)
    return state


def ask(person, *texts):
    senders = ["user", "assistant"]
    messages = [{"sender": senders[index % 2], "text": text} for index, text in enumerate(texts)]
    return person.post("/chat", json={"messages": messages})


def test_every_role_gets_a_live_answer(gemini, admin, instructor, student):
    for person in (admin, instructor, student):
        reply = ask(person, "What is a loop?")
        assert reply.status_code == 200
        assert reply.json() == {"reply": "A loop repeats work.", "model": get_settings().gemini_model}


def test_the_whole_conversation_is_sent_without_personal_details(gemini, student):
    ask(student, "What is a loop?", "It repeats work.", "Show an example")
    url, request = gemini["calls"][0]
    assert [item["role"] for item in request["json"]["contents"]] == ["user", "model", "user"]
    assert "fake-key" not in url
    assert student.email not in str(request["json"]) and "Sara" not in str(request["json"])


def test_visitors_cannot_use_the_assistant(client):
    assert client.post("/api/chat", json={"messages": [{"sender": "user", "text": "Hi"}]}).status_code == 401


def test_the_assistant_is_closed_during_an_exam(world, gemini, instructor, student):  # noqa: F811
    start(student, make_assessment(instructor, world))
    reply = ask(student, "What is the answer to question 1?")
    assert reply.status_code == 409
    assert gemini["calls"] == []


def test_a_failure_is_reported_and_never_replaced_by_a_stored_answer(gemini, student):
    gemini["status"] = 429
    reply = ask(student, "What is a loop?")
    assert reply.status_code == 503
    assert "quota" in reply.json()["detail"]
    assert len(gemini["calls"]) == 3  # the main model, then two backups


def test_a_backup_model_answers_when_the_main_one_is_busy(gemini, monkeypatch, student):
    works = ai_service.httpx.post

    def main_is_busy(url, **kwargs):
        return httpx.Response(503, json={}) if get_settings().gemini_model in url else works(url, **kwargs)

    monkeypatch.setattr(ai_service.httpx, "post", main_is_busy)
    reply = ask(student, "What is a loop?")
    assert reply.status_code == 200
    assert reply.json()["model"] == "gemini-3.1-flash-lite"


def test_a_slow_ai_does_not_keep_people_waiting_forever(gemini, monkeypatch, student):
    gemini["status"] = 503
    clock = iter(range(0, 1000, 31))  # every attempt takes 31 seconds
    monkeypatch.setattr(ai_service, "monotonic", lambda: next(clock))
    assert ask(student, "What is a loop?").status_code == 503
    assert len(gemini["calls"]) == 1


def test_without_a_key_the_assistant_says_so(student):
    reply = ask(student, "What is a loop?")
    assert reply.status_code == 503
    assert "no AI key" in reply.json()["detail"]


def test_empty_long_and_too_many_messages_are_refused(gemini, student):
    assert ask(student, "   ").status_code == 422
    assert ask(student, "x" * 4001).status_code == 422
    assert ask(student, "Hi", "Hello").status_code == 422  # must end with a question
    for _ in range(chat_messages.limit):
        chat_messages.add(str(student.id))
    assert ask(student, "One more").status_code == 429
