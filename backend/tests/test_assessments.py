"""The most important business rules: timer, duplicates, hidden answers and grading."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from types import SimpleNamespace

import pytest
from sqlalchemy.exc import IntegrityError

from app.database.session import utc_now
from app.models import AssessmentAttempt, QuestionOption, Recommendation, Result


@pytest.fixture
def world(admin, instructor, student):
    """A course with two topics, one enrolled student and four approved questions."""
    body = {"code": "PY1", "title": "Python", "instructor_id": instructor.id}
    course = admin.post("/admin/courses", json=body).json()
    admin.post(f"/admin/courses/{course['id']}/enrollments", json={"student_ids": [student.id]})
    topics, questions = [], []
    for name in ("Python Loops", "Python Functions"):
        advice = {"name": name, "revision_advice": f"Revise {name}."}
        topic = instructor.post(f"/instructor/courses/{course['id']}/topics", json=advice).json()
        topics.append(topic)
        body = {"topic_id": topic["id"], "difficulty": "easy", "count": 2}
        questions += instructor.post("/instructor/questions/generate", json=body).json()["questions"]
    ids = [question["id"] for question in questions]
    instructor.post("/instructor/questions/status", json={"question_ids": ids, "status": "approved"})
    return SimpleNamespace(course=course, topics=topics, questions=questions, ids=ids)


def form(world, **changes):
    return {
        "course_id": world.course["id"], "title": "Loops test", "question_count": 4, "marks_per_question": 5,
        "passing_marks": 10, "duration_minutes": 30, "question_ids": world.ids,
    } | changes


def make_assessment(instructor, world, publish=True, **changes):
    response = instructor.post("/instructor/assessments", json=form(world, **changes))
    assert response.status_code == 201, response.text
    assessment_id = response.json()["id"]
    if publish:
        assert instructor.post(f"/instructor/assessments/{assessment_id}/publish").status_code == 200
    return assessment_id


def answers(world, correct):
    """Answer the first `correct` questions rightly and the others wrongly."""
    chosen = []
    for index, question in enumerate(world.questions):
        want = index < correct
        option = next(option for option in question["options"] if option["is_correct"] == want)
        chosen.append({"question_id": question["id"], "option_id": option["id"]})
    return chosen


def start(student, assessment_id):
    return student.post(f"/student/assessments/{assessment_id}/start")


def submit(student, attempt_id, chosen=()):
    return student.post(f"/student/attempts/{attempt_id}/submit", json={"answers": list(chosen)})


def move_time(db, attempt_id, seconds):
    """Pretend time has passed by moving the stored expiry time."""
    attempt = db.get(AssessmentAttempt, attempt_id)
    attempt.expires_at = utc_now() + timedelta(seconds=seconds)
    db.commit()


# ---------- Publishing ----------

def test_draft_questions_cannot_be_used(instructor, world):
    instructor.post("/instructor/questions/status", json={"question_ids": world.ids[:1], "status": "draft"})
    assert instructor.post("/instructor/assessments", json=form(world)).status_code == 409


def test_publish_rechecks_approval(instructor, world):
    assessment_id = make_assessment(instructor, world, publish=False)
    instructor.post("/instructor/questions/status", json={"question_ids": world.ids[:1], "status": "draft"})
    response = instructor.post(f"/instructor/assessments/{assessment_id}/publish")
    assert response.status_code == 409 and "approval" in response.json()["detail"]


def test_publish_needs_the_full_number_of_questions(instructor, world):
    assessment_id = make_assessment(instructor, world, publish=False, question_ids=world.ids[:2])
    assert instructor.post(f"/instructor/assessments/{assessment_id}/publish").status_code == 409


def test_impossible_settings_are_rejected(instructor, world):
    for bad in ({"passing_marks": 21}, {"duration_minutes": 0}, {"question_ids": [world.ids[0]] * 2}):
        assert instructor.post("/instructor/assessments", json=form(world, **bad)).status_code == 422


def test_published_questions_are_locked(instructor, world):
    make_assessment(instructor, world)
    question = world.questions[0]
    body = {
        "topic_id": question["topic_id"], "difficulty": "easy", "text": "Changed text?",
        "options": ["a", "b", "c", "d"], "correct_index": 0, "explanation": "Because.",
    }
    assert instructor.put(f"/instructor/questions/{question['id']}", json=body).status_code == 409
    assert instructor.delete(f"/instructor/questions/{question['id']}").status_code == 409


# ---------- Starting ----------

def test_only_enrolled_students_can_start(instructor, world, make_user):
    outsider = make_user("student")
    assessment_id = make_assessment(instructor, world)
    assert start(outsider, assessment_id).status_code == 403
    assert outsider.get("/student/assessments").json() == []


def test_availability_window(instructor, student, world):
    now = utc_now()
    future = make_assessment(instructor, world, available_from=(now + timedelta(hours=1)).isoformat())
    draft = make_assessment(instructor, world, publish=False)
    assert start(student, future).status_code == 409
    assert start(student, draft).status_code == 404
    # The deadline also shortens the timer: 30 minutes allowed, but only 10 minutes left.
    soon = make_assessment(instructor, world, available_until=(now + timedelta(minutes=10)).isoformat())
    assert start(student, soon).json()["seconds_remaining"] <= 600


def test_refresh_keeps_the_same_timer(instructor, student, world):
    assessment_id = make_assessment(instructor, world)
    first = start(student, assessment_id).json()
    refreshed = student.get(f"/student/attempts/{first['attempt_id']}").json()
    restarted = start(student, assessment_id).json()
    # Compare moments, not text: the database may answer in the computer's own time zone.
    deadlines = {datetime.fromisoformat(reply["expires_at"]) for reply in (first, refreshed, restarted)}
    assert len(deadlines) == 1
    assert restarted["attempt_id"] == first["attempt_id"]


def test_saved_answers_survive_a_refresh(instructor, student, world):
    exam = start(student, make_assessment(instructor, world)).json()
    answer = answers(world, 4)[0]
    assert student.put(f"/student/attempts/{exam['attempt_id']}/answer", json=answer).status_code == 200
    refreshed = student.get(f"/student/attempts/{exam['attempt_id']}").json()
    assert refreshed["questions"][0]["selected_option_id"] == answer["option_id"]


# ---------- Hidden answers ----------

def test_correct_answers_are_hidden_until_release(instructor, student, world):
    assessment_id = make_assessment(instructor, world)
    exam = start(student, assessment_id)
    assert "is_correct" not in exam.text and "explanation" not in exam.text
    attempt_id = exam.json()["attempt_id"]
    submitted = submit(student, attempt_id, answers(world, 4))
    assert submitted.json()["results_visible"] is False
    assert "score" not in submitted.json()

    assert student.get(f"/student/results/{attempt_id}").status_code == 403
    assert student.get("/student/results").json() == []
    listed = student.get("/student/assessments").json()[0]
    assert listed["state"] == "awaiting_results" and listed["percentage"] is None
    assert student.get("/student/dashboard").json()["analytics"]["summary"]["result_count"] == 0

    assert instructor.post(f"/instructor/assessments/{assessment_id}/release").status_code == 200
    review = student.get(f"/student/results/{attempt_id}").json()
    assert review["result"]["percentage"] == 100
    assert review["questions"][0]["explanation"]


def test_results_wait_for_students_still_working(instructor, student, world, admin, make_user):
    assessment_id = make_assessment(instructor, world)
    start(student, assessment_id)
    assert instructor.post(f"/instructor/assessments/{assessment_id}/release").status_code == 409


def test_nobody_can_start_after_release(instructor, student, world, admin, make_user):
    late = make_user("student")
    admin.post(f"/admin/courses/{world.course['id']}/enrollments", json={"student_ids": [late.id]})
    assessment_id = make_assessment(instructor, world)
    submit(student, start(student, assessment_id).json()["attempt_id"])
    instructor.post(f"/instructor/assessments/{assessment_id}/release")
    assert start(late, assessment_id).status_code == 409


def test_practice_quiz_shows_results_at_once(instructor, student, world):
    exam = start(student, make_assessment(instructor, world, instant_results=True)).json()
    assert submit(student, exam["attempt_id"], answers(world, 2)).json()["results_visible"] is True
    assert student.get(f"/student/results/{exam['attempt_id']}").status_code == 200


def test_a_student_cannot_open_another_students_attempt(instructor, student, world, make_user):
    exam = start(student, make_assessment(instructor, world, instant_results=True)).json()
    submit(student, exam["attempt_id"])
    other = make_user("student")
    assert other.get(f"/student/results/{exam['attempt_id']}").status_code == 404
    assert other.get(f"/student/attempts/{exam['attempt_id']}").status_code == 404


# ---------- Submitting ----------

def test_duplicate_submission_is_blocked(instructor, student, world):
    assessment_id = make_assessment(instructor, world)
    exam = start(student, assessment_id).json()
    assert submit(student, exam["attempt_id"], answers(world, 4)).status_code == 200
    assert submit(student, exam["attempt_id"], answers(world, 0)).status_code == 409
    assert start(student, assessment_id).status_code == 409


def test_simultaneous_requests_create_one_attempt_and_one_result(instructor, student, world, db):
    assessment_id = make_assessment(instructor, world)
    with ThreadPoolExecutor(8) as pool:
        starts = list(pool.map(lambda _: start(student, assessment_id), range(8)))
        assert {response.status_code for response in starts} == {200}
        attempt_id = starts[0].json()["attempt_id"]
        submits = list(pool.map(lambda _: submit(student, attempt_id, answers(world, 4)), range(8)))
    assert sorted(response.status_code for response in submits) == [200] + [409] * 7
    assert db.query(AssessmentAttempt).count() == 1
    assert db.query(Result).count() == 1


def test_answers_must_belong_to_the_question(instructor, student, world):
    exam = start(student, make_assessment(instructor, world)).json()
    wrong_pair = {
        "question_id": world.ids[0], "option_id": world.questions[1]["options"][0]["id"],
    }
    assert student.put(f"/student/attempts/{exam['attempt_id']}/answer", json=wrong_pair).status_code == 400


# ---------- Time is up ----------

def test_late_answers_are_ignored(instructor, student, world, db):
    exam = start(student, make_assessment(instructor, world, instant_results=True)).json()
    path = f"/student/attempts/{exam['attempt_id']}"
    student.put(f"{path}/answer", json=answers(world, 4)[0])
    move_time(db, exam["attempt_id"], -60)
    assert student.put(f"{path}/answer", json=answers(world, 4)[1]).status_code == 409
    # The router dependency already graded the expired attempt with the one saved answer.
    assert submit(student, exam["attempt_id"], answers(world, 4)).status_code == 409
    result = student.get(f"/student/results/{exam['attempt_id']}").json()["result"]
    assert (result["score"], result["status"]) == (5, "expired")


def test_automatic_submit_at_zero_is_accepted(instructor, student, world, db):
    exam = start(student, make_assessment(instructor, world, instant_results=True)).json()
    move_time(db, exam["attempt_id"], -1)  # inside the five-second grace time
    response = submit(student, exam["attempt_id"], answers(world, 4))
    assert response.json()["status"] == "expired"
    assert student.get(f"/student/results/{exam['attempt_id']}").json()["result"]["score"] == 20


def test_abandoned_exam_is_graded_when_someone_looks(instructor, student, world, db):
    exam = start(student, make_assessment(instructor, world)).json()
    move_time(db, exam["attempt_id"], -60)
    rows = instructor.get("/reports/results").json()
    assert [(row["score"], row["status"]) for row in rows] == [(0, "expired")]


# ---------- Grading, recommendations and analytics ----------

def test_grading_and_below_50_recommendation(instructor, student, world, db):
    """Three right: Loops 2/2 = 100%, Functions 1/2 = 50%. Exactly 50% is not below 50%."""
    exam = start(student, make_assessment(instructor, world, instant_results=True)).json()
    submit(student, exam["attempt_id"], answers(world, 3))
    review = student.get(f"/student/results/{exam['attempt_id']}").json()
    assert (review["result"]["score"], review["result"]["percentage"]) == (15, 75)
    assert review["result"]["passed"] is True
    assert review["recommendations"] == []


def test_weak_topic_gets_a_recommendation_with_materials(instructor, student, world):
    weak = world.topics[1]
    note = {"topic_id": weak["id"], "title": "Function notes", "kind": "note", "text_content": "def f(): ..."}
    instructor.post("/instructor/materials", data=note)
    assessment_id = make_assessment(instructor, world, passing_marks=11)
    exam = start(student, assessment_id).json()
    submit(student, exam["attempt_id"], answers(world, 2))
    assert student.get("/student/recommendations").json() == []  # would reveal the score early

    instructor.post(f"/instructor/assessments/{assessment_id}/release")
    [item] = student.get("/student/recommendations").json()
    assert item["topic_name"] == "Python Functions"
    assert item["topic_percentage"] == 0
    assert "Revise Python Functions." in item["message"]
    assert [material["title"] for material in item["materials"]] == ["Function notes"]
    assert student.get("/student/results").json()[0]["passed"] is False  # 10 of 20, needs 11

    plan = student.post(f"/student/recommendations/{item['id']}/study-plan").json()
    assert plan["study_plan_source"] == "template" and len(plan["study_plan"]) >= 3
    done = student.patch(f"/student/recommendations/{item['id']}", json={"is_completed": True}).json()
    assert done["is_completed"] is True


def test_dashboards_match_the_database(instructor, student, world, admin, make_user):
    second = make_user("student", "Second Student")
    admin.post(f"/admin/courses/{world.course['id']}/enrollments", json={"student_ids": [second.id]})
    assessment_id = make_assessment(instructor, world, instant_results=True)
    for person, correct in ((student, 4), (second, 1)):
        submit(person, start(person, assessment_id).json()["attempt_id"], answers(world, correct))

    for dashboard in (admin.get("/admin/dashboard").json(), instructor.get("/instructor/dashboard").json()):
        assert dashboard["analytics"]["summary"] == {"average": 62.5, "pass_rate": 50.0, "result_count": 2}
        topics = {topic["topic_name"]: topic["percentage"] for topic in dashboard["analytics"]["topics"]}
        assert topics == {"Python Loops": 75.0, "Python Functions": 50.0}
    assert student.get("/student/progress").json()["analytics"]["summary"]["average"] == 100

    profile = instructor.get(f"/instructor/students/{second.id}").json()
    assert profile["student"]["average"] == 25
    assert len(profile["recommendations"]) == 1  # Functions 0%; Loops is exactly 50%


def test_result_search_and_csv_export(instructor, world, admin, make_user):
    cheeky = make_user("student", "=HYPERLINK(1)")
    admin.post(f"/admin/courses/{world.course['id']}/enrollments", json={"student_ids": [cheeky.id]})
    submit(cheeky, start(cheeky, make_assessment(instructor, world)).json()["attempt_id"])
    assert len(instructor.get("/reports/results", params={"q": "loops"}).json()) == 1
    assert instructor.get("/reports/results", params={"passed": True}).json() == []
    export = admin.get("/reports/results/export")
    assert "'=HYPERLINK(1)" in export.text
    submitted = datetime.strptime(export.text.strip().rsplit(",", 1)[1], "%Y-%m-%d %H:%M")
    assert abs(utc_now().replace(tzinfo=None) - submitted) < timedelta(minutes=2)  # the column is in UTC


def test_reports_respect_ownership(instructor, student, world, make_user):
    exam = start(student, make_assessment(instructor, world)).json()
    submit(student, exam["attempt_id"])
    outsider = make_user("instructor")
    assert outsider.get("/reports/results").json() == []
    assert outsider.get(f"/reports/results/{exam['attempt_id']}").status_code == 404
    assert outsider.get(f"/instructor/students/{student.id}").status_code == 404
    assert student.get("/reports/results").status_code == 403


# ---------- Database safeguards ----------

def test_database_blocks_duplicates_even_without_our_code(instructor, student, world, db):
    exam = start(student, make_assessment(instructor, world)).json()
    submit(student, exam["attempt_id"])
    now = utc_now()
    attempt = db.get(AssessmentAttempt, exam["attempt_id"])
    copies = [
        AssessmentAttempt(assessment_id=attempt.assessment_id, student_id=student.id, started_at=now, expires_at=now),
        Result(attempt_id=attempt.id, score=20, total_marks=20, percentage=100, passed=True),
        QuestionOption(question_id=world.ids[0], position=9, text="second correct", is_correct=True),
    ]
    for copy in copies:
        db.add(copy)
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()
    assert db.query(Recommendation).count() == 2
