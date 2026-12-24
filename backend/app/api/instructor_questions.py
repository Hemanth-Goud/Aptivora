"""Instructor endpoints: AI generation, review, editing and approval of questions."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import contains_eager, selectinload

from app.api.deps import DbSession, InstructorUser, require_role
from app.core.rate_limit import ai_requests
from app.models import INSTRUCTOR, Course, Question, Topic
from app.schemas.common import Difficulty, Message
from app.schemas.question import GenerateIn, GenerateOut, QuestionCreateIn, QuestionOut, QuestionStatusIn
from app.services import access_service as access
from app.services import question_service
from app.services.activity_service import log_activity
from app.services.ai_service import generate_questions

router = APIRouter(
    prefix="/instructor/questions",
    tags=["Instructor: questions"],
    dependencies=[Depends(require_role(INSTRUCTOR))],
)


@router.get("", response_model=list[QuestionOut])
def list_questions(
    user: InstructorUser,
    db: DbSession,
    q: str = "",
    course_id: int | None = None,
    topic_id: int | None = None,
    difficulty: Difficulty | None = None,
    status: Literal["draft", "approved", "rejected"] | None = None,
    source: Literal["gemini", "demo_bank", "manual"] | None = None,
):
    query = (
        select(Question, question_service.is_locked())
        .join(Question.topic)
        .join(Topic.course)
        .options(contains_eager(Question.topic).contains_eager(Topic.course), selectinload(Question.options))
        .where(Course.instructor_id == user.id)
        .order_by(Question.id.desc())
    )
    if q.strip():
        query = query.where(Question.text.icontains(q.strip(), autoescape=True))
    for column, value in (
        (Course.id, course_id),
        (Topic.id, topic_id),
        (Question.difficulty, difficulty),
        (Question.status, status),
        (Question.source, source),
    ):
        if value is not None:
            query = query.where(column == value)
    return [question_service.question_to_dict(question, locked) for question, locked in db.execute(query)]


@router.post("/generate", response_model=GenerateOut, status_code=201)
def generate(data: GenerateIn, user: InstructorUser, db: DbSession):
    """Ask the AI for questions and save them as DRAFTS. Nothing is published here."""
    topic = access.instructor_topic(db, user, data.topic_id)
    course = topic.course
    material_text = None
    if data.material_id:
        material = access.readable_material(db, user, data.material_id)
        if material.topic.course_id != course.id:
            raise HTTPException(400, "Choose a material from the same course.")
        material_text = material.text_content
        if not material_text:
            raise HTTPException(400, "This material has no readable text. Choose a note, PDF, DOCX or TXT file.")

    key = str(user.id)
    ai_requests.check(key, "You have reached the hourly limit for generating questions. Please try again later.")
    ai_requests.add(key)
    already_used = set(db.scalars(select(Question.text).where(Question.topic_id == topic.id)))
    db.commit()  # give the database connection back while we wait for the AI

    generated = generate_questions(
        course.title,
        topic.name,
        data.difficulty,
        data.count,
        material_text,
        already_used,
        data.instructions,
        data.allow_demo,
    )
    questions = [
        question_service.build_question(
            content,
            topic_id=topic.id,
            difficulty=data.difficulty,
            source=generated.source,
            user_id=user.id,
            model=generated.model,
        )
        for content in generated.questions
    ]
    db.add_all(questions)
    label = "AI" if generated.source == "gemini" else "demo"
    log_activity(db, user, f"Created {len(questions)} {label} draft question(s) for {topic.name}", course.id)
    db.commit()
    for question in questions:
        db.refresh(question)
    return {
        "source": generated.source,
        "notice": generated.notice,
        "questions": [question_service.question_to_dict(question, False) for question in questions],
    }


@router.post("", response_model=QuestionOut, status_code=201)
def write_question(data: QuestionCreateIn, user: InstructorUser, db: DbSession):
    access.instructor_topic(db, user, data.topic_id)
    question = question_service.build_question(
        data, topic_id=data.topic_id, difficulty=data.difficulty, source="manual", user_id=user.id
    )
    db.add(question)
    db.commit()
    db.refresh(question)
    return question_service.question_to_dict(question, False)


@router.put("/{question_id}", response_model=QuestionOut)
def edit_question(question_id: int, data: QuestionCreateIn, user: InstructorUser, db: DbSession):
    """An edited question becomes a draft again, so it must be re-approved."""
    question = access.instructor_question(db, user, question_id)
    access.instructor_topic(db, user, data.topic_id)
    db.refresh(question, with_for_update={"of": Question})
    if question_service.locked_question_ids(db, [question_id]):
        raise HTTPException(409, "This question is in a published assessment, so it can no longer be edited.")
    question_service.apply_content(db, question, data)
    question.topic_id, question.difficulty = data.topic_id, data.difficulty
    question.status, question.approved_at = "draft", None
    db.commit()
    db.refresh(question)
    return question_service.question_to_dict(question, False)


@router.post("/status", response_model=Message)
def change_status(data: QuestionStatusIn, user: InstructorUser, db: DbSession):
    """Approve, reject, or send back to draft."""
    ids = set(data.question_ids)
    questions = list(
        db.scalars(
            select(Question)
            .join(Question.topic)
            .join(Topic.course)
            .where(Question.id.in_(ids), Course.instructor_id == user.id)
            .with_for_update(of=Question)
        )
    )
    if len(questions) != len(ids):
        raise HTTPException(404, "One or more questions were not found in your courses.")
    question_service.set_status(db, questions, data.status)
    db.commit()
    return {"message": f"{len(questions)} question(s) marked as {data.status}."}


@router.delete("/{question_id}", response_model=Message)
def delete_question(question_id: int, user: InstructorUser, db: DbSession):
    db.delete(access.instructor_question(db, user, question_id))
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "This question is used in an assessment. Remove it from there first.") from None
    return {"message": "Question deleted."}
