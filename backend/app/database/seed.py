"""Fill the database with fictional demo data.

    python -m app.database.seed            adds demo data only if the database is empty
    python -m app.database.seed --reset    DELETES EVERYTHING, then adds fresh demo data

Seeded exams are graded by the same grade_attempt() function that real exams use, so the
demo scores, charts and recommendations are calculated, not typed in.
"""

import io
import random
import sys
from datetime import timedelta

from docx import Document
from sqlalchemy import select, text

from app.core.security import hash_password
from app.database.demo_content import ASSESSMENTS, COURSES, DEMO_PASSWORDS, PEOPLE, TOPICS
from app.database.session import Base, SessionLocal, utc_now
from app.models import (
    ActivityLog,
    Assessment,
    AssessmentAttempt,
    AssessmentQuestion,
    Course,
    Enrollment,
    LearningMaterial,
    Question,
    Recommendation,
    StudentAnswer,
    Topic,
    User,
)
from app.schemas.question import QuestionContent
from app.services.ai_service import QUESTION_BANK
from app.services.attempt_service import grade_attempt
from app.services.file_service import extract_text
from app.services.question_service import build_question

NOW = utc_now()


def worksheet(topic: str, advice: str) -> bytes:
    """Create a small real Word file, so there is something to download."""
    document = Document()
    document.add_heading(f"{topic}: practice worksheet", level=1)
    document.add_paragraph(advice)
    for number, item in enumerate(QUESTION_BANK[topic]["medium"], start=1):
        document.add_paragraph(f"{number}. {item['text']}")
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def add_people(db) -> dict[str, User]:
    hashes = {role: hash_password(password) for role, password in DEMO_PASSWORDS.items()}
    people = {}
    for role, name, email in PEOPLE:
        user = User(full_name=name, email=email, role=role, password_hash=hashes[role], is_demo=True)
        people[email.split("@")[0]] = user
        db.add(user)
    db.flush()
    return people


def add_courses(db, people) -> dict[str, Course]:
    courses = {}
    for code, title, description, teacher, students in COURSES:
        course = Course(
            code=code, title=title, description=description, instructor_id=people[teacher].id if teacher else None
        )
        db.add(course)
        db.flush()
        db.add_all(Enrollment(student_id=people[name].id, course_id=course.id) for name in students)
        courses[code] = course
    return courses


def add_topics(db, courses) -> dict[str, Topic]:
    topics = {}
    for name, (code, advice, (link_title, link), note) in TOPICS.items():
        topic = Topic(course_id=courses[code].id, name=name, revision_advice=advice)
        db.add(topic)
        db.flush()
        data = worksheet(name, advice)
        file_name = f"{name.lower().replace(' ', '-')}-worksheet.docx"
        db.add_all([
            LearningMaterial(topic_id=topic.id, title=f"{name}: study notes", kind="note", text_content=note,
                             description="The key ideas on one page."),
            LearningMaterial(topic_id=topic.id, title=link_title, kind="link", url=link,
                             description="Official documentation for further reading."),
            LearningMaterial(topic_id=topic.id, title=f"{name}: worksheet", kind="file", file_name=file_name,
                             file_data=data, file_size=len(data), text_content=extract_text(file_name, data),
                             description="Practice questions to solve on paper."),
        ])
        topics[name] = topic
    return topics


def add_questions(db, topics) -> dict[str, list[Question]]:
    """Five approved questions for each topic, plus two drafts waiting for review."""
    shuffler = random.Random(7)  # a fixed seed gives the same demo data every time
    approved = {}
    for name, topic in topics.items():
        approved[name] = []
        for level, keep in (("easy", 2), ("medium", 2), ("hard", 1)):
            for index, item in enumerate(QUESTION_BANK[name][level][:3]):
                is_draft = index >= keep
                if is_draft and level == "hard":
                    continue
                options = [item["correct"], *item["wrong"]]
                shuffler.shuffle(options)
                content = QuestionContent(
                    text=item["text"], options=options, explanation=item["explanation"],
                    correct_index=options.index(item["correct"]),
                )
                question = build_question(
                    content, topic_id=topic.id, difficulty=level, source="demo_bank",
                    user_id=topic.course.instructor_id,
                )
                if not is_draft:
                    question.status, question.approved_at = "approved", NOW - timedelta(days=30)
                    approved[name].append(question)
                db.add(question)
    db.flush()
    return approved


def add_assessments(db, people, topics, approved) -> None:
    for plan in ASSESSMENTS:
        questions = [question for name in plan["topics"] for question in approved[name][: plan["per_topic"]]]
        count = len(questions)
        assessment = Assessment(
            course_id=topics[plan["topics"][0]].course_id, title=plan["title"], description=plan["description"],
            question_count=count, marks_per_question=2, passing_marks=count,  # half of all marks
            duration_minutes=plan["duration"], status=plan["status"], instant_results=plan.get("instant", False),
            difficulty="mixed",
            question_links=[
                AssessmentQuestion(question_id=question.id, position=index)
                for index, question in enumerate(questions)
            ],
        )
        db.add(assessment)
        db.flush()
        for number, (name, scores) in enumerate(plan.get("scores", {}).items()):
            started = NOW - timedelta(days=plan["days_ago"] - number % 3, minutes=40 * number)
            add_attempt(db, assessment, people[name], started, questions, scores, plan["per_topic"])
        if plan.get("release"):
            assessment.results_released_at = NOW - timedelta(days=plan["days_ago"] - 3)


def add_attempt(db, assessment, student, started, questions, scores, per_topic) -> None:
    """Choose right or wrong options to match the plan, then let the real grader mark them."""
    attempt = AssessmentAttempt(
        assessment=assessment, student_id=student.id, started_at=started,
        expires_at=started + timedelta(minutes=assessment.duration_minutes),
    )
    for index, question in enumerate(questions):
        want_correct = index % per_topic < scores[index // per_topic]
        option = next(option for option in question.options if option.is_correct == want_correct)
        attempt.answers.append(StudentAnswer(question_id=question.id, selected_option_id=option.id))
    db.add(attempt)
    db.flush()
    grade_attempt(db, attempt, expired=False)
    attempt.submitted_at = started + timedelta(minutes=assessment.duration_minutes * 0.7)
    db.flush()
    for item in db.scalars(select(Recommendation).where(Recommendation.attempt_id == attempt.id)):
        item.created_at = attempt.submitted_at
    db.add(ActivityLog(
        user_id=student.id, course_id=assessment.course_id, created_at=attempt.submitted_at,
        message=f"Submitted “{assessment.title}”",
    ))


def seed(reset: bool = False) -> None:
    with SessionLocal() as db:
        if reset:
            names = ", ".join(table.name for table in Base.metadata.sorted_tables)
            db.execute(text(f"TRUNCATE {names} RESTART IDENTITY CASCADE"))
        elif db.scalar(select(User.id).limit(1)):
            print("The database already has users, so no demo data was added.")
            return
        people = add_people(db)
        courses = add_courses(db, people)
        topics = add_topics(db, courses)
        approved = add_questions(db, topics)
        add_assessments(db, people, topics, approved)
        db.commit()
    print("Demo data added. Demo logins are listed in README.md.")


if __name__ == "__main__":
    seed(reset="--reset" in sys.argv)
