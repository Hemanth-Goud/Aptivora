"""Saving and changing questions."""

from fastapi import HTTPException
from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.database.session import utc_now
from app.models import Assessment, AssessmentQuestion, Question, QuestionOption
from app.schemas.question import QuestionContent


def locked_question_ids(db: Session, question_ids: list[int]) -> set[int]:
    """Questions in a published or closed assessment must not change any more."""
    return set(
        db.scalars(
            select(AssessmentQuestion.question_id)
            .join(Assessment, Assessment.id == AssessmentQuestion.assessment_id)
            .where(AssessmentQuestion.question_id.in_(question_ids), Assessment.status != "draft")
        )
    )


def is_locked():
    """The same rule as a column, for lists."""
    return exists().where(
        AssessmentQuestion.question_id == Question.id,
        Assessment.id == AssessmentQuestion.assessment_id,
        Assessment.status != "draft",
    )


def question_to_dict(question: Question, locked: bool) -> dict:
    topic = question.topic
    return {
        "id": question.id,
        "text": question.text,
        "explanation": question.explanation,
        "difficulty": question.difficulty,
        "status": question.status,
        "source": question.source,
        "ai_model": question.ai_model,
        "topic_id": topic.id,
        "topic_name": topic.name,
        "course_id": topic.course.id,
        "course_title": topic.course.title,
        "is_locked": locked,
        "options": [
            {"id": option.id, "text": option.text, "is_correct": option.is_correct}
            for option in question.options
        ],
        "created_at": question.created_at,
    }


def build_question(
    content: QuestionContent, *, topic_id: int, difficulty: str, source: str, user_id: int, model: str | None = None
) -> Question:
    """Every new question starts as a draft, no matter who or what wrote it."""
    return Question(
        topic_id=topic_id,
        created_by=user_id,
        text=content.text,
        explanation=content.explanation,
        difficulty=difficulty,
        source=source,
        ai_model=model,
        status="draft",
        options=[
            QuestionOption(position=index, text=text, is_correct=index == content.correct_index)
            for index, text in enumerate(content.options)
        ],
    )


def apply_content(db: Session, question: Question, content: QuestionContent) -> None:
    question.text, question.explanation = content.text, content.explanation
    for option in question.options:
        option.is_correct = False
    db.flush()  # clear the old correct option first: the database allows only one
    for option, text in zip(question.options, content.options, strict=True):
        option.text = text
        option.is_correct = option.position == content.correct_index


def set_status(db: Session, questions: list[Question], status: str) -> None:
    if locked_question_ids(db, [question.id for question in questions]):
        raise HTTPException(409, "A question in a published assessment cannot change status.")
    for question in questions:
        question.status = status
        question.approved_at = utc_now() if status == "approved" else None
