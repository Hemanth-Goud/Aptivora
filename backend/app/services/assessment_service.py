"""Creating, publishing, closing and releasing assessments, and reviewing results."""

from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.database.session import utc_now
from app.models import (
    Assessment,
    AssessmentAttempt,
    AssessmentQuestion,
    Course,
    Question,
    Recommendation,
    Result,
    StudentAnswer,
    Topic,
    User,
)
from app.schemas.assessment import AssessmentIn
from app.services import analytics_service
from app.services.recommendation_service import list_recommendations


def list_assessments(db: Session, *filters, search: str = "") -> list[dict]:
    selected = (
        select(func.count()).where(AssessmentQuestion.assessment_id == Assessment.id).scalar_subquery()
    )
    attempts = (
        select(func.count()).where(AssessmentAttempt.assessment_id == Assessment.id).scalar_subquery()
    )
    average = (
        select(func.avg(Result.percentage))
        .join(AssessmentAttempt, AssessmentAttempt.id == Result.attempt_id)
        .where(AssessmentAttempt.assessment_id == Assessment.id)
        .scalar_subquery()
    )
    query = (
        select(Assessment, Course, selected, attempts, average)
        .join(Course, Course.id == Assessment.course_id)
        .where(*filters)
        .order_by(Assessment.id.desc())
    )
    if search:
        query = query.where(
            or_(Assessment.title.icontains(search, autoescape=True), Course.title.icontains(search, autoescape=True))
        )
    copied = (
        "id", "title", "description", "course_id", "difficulty", "question_count", "marks_per_question",
        "total_marks", "passing_marks", "duration_minutes", "available_from", "available_until", "status",
        "instant_results", "results_released_at",
    )
    return [
        {field: getattr(assessment, field) for field in copied}
        | {
            "course_code": course.code,
            "course_title": course.title,
            "selected_count": selected_count,
            "attempt_count": attempt_count,
            "average": None if mean is None else round(float(mean), 1),
        }
        for assessment, course, selected_count, attempt_count, mean in db.execute(query)
    ]


def save_assessment(db: Session, assessment: Assessment, data: AssessmentIn) -> None:
    """Copy the form into a draft assessment. Only approved questions may be selected."""
    questions = db.scalars(
        select(Question)
        .join(Question.topic)
        .where(Question.id.in_(data.question_ids), Topic.course_id == data.course_id)
    ).all()
    if len(questions) != len(data.question_ids):
        raise HTTPException(400, "Some selected questions do not belong to this course.")
    if any(question.status != "approved" for question in questions):
        raise HTTPException(409, "Only approved questions can be added to an assessment.")
    if data.difficulty != "mixed" and any(question.difficulty != data.difficulty for question in questions):
        raise HTTPException(400, f"Select only {data.difficulty} questions, or set the difficulty to mixed.")
    if len(data.question_ids) > data.question_count:
        raise HTTPException(400, f"You selected more than {data.question_count} questions.")

    for field, value in data.model_dump(exclude={"question_ids"}).items():
        setattr(assessment, field, value)
    assessment.question_links = []
    db.add(assessment)
    db.flush()  # remove the old links before adding the new ones
    assessment.question_links = [
        AssessmentQuestion(question_id=question_id, position=index)
        for index, question_id in enumerate(data.question_ids)
    ]


def require_draft(assessment: Assessment) -> None:
    if assessment.status != "draft":
        raise HTTPException(409, "Only draft assessments can be changed. Unpublish it first.")


def publish(db: Session, assessment: Assessment) -> None:
    """The gate that keeps unapproved questions away from students."""
    require_draft(assessment)
    questions = db.scalars(
        select(Question)
        .join(AssessmentQuestion, AssessmentQuestion.question_id == Question.id)
        .where(AssessmentQuestion.assessment_id == assessment.id)
        .with_for_update(of=Question)
        .execution_options(populate_existing=True)
    ).all()
    if len(questions) != assessment.question_count:
        raise HTTPException(
            409, f"Select {assessment.question_count} questions before publishing. You have {len(questions)}."
        )
    waiting = sum(question.status != "approved" for question in questions)
    if waiting:
        raise HTTPException(409, f"{waiting} question(s) still need your approval before publishing.")
    if assessment.available_until and assessment.available_until <= utc_now():
        raise HTTPException(409, "The closing time is in the past. Please change it first.")
    if not assessment.course.is_active:
        raise HTTPException(409, "This course is inactive, so students cannot see its assessments.")
    assessment.status = "published"


def _attempt_count(db: Session, assessment: Assessment, *filters) -> int:
    return db.scalar(
        select(func.count()).where(AssessmentAttempt.assessment_id == assessment.id, *filters)
    )


def unpublish(db: Session, assessment: Assessment) -> None:
    if assessment.status != "published":
        raise HTTPException(409, "Only a published assessment can be unpublished.")
    if _attempt_count(db, assessment):
        raise HTTPException(409, "Students have already started this assessment. You can close it instead.")
    assessment.status = "draft"


def close(assessment: Assessment) -> None:
    if assessment.status != "published":
        raise HTTPException(409, "Only a published assessment can be closed.")
    assessment.status = "closed"


def release_results(db: Session, assessment: Assessment) -> None:
    """Show scores and answers to students. Also closes the assessment, so nobody can
    start it after the answers are out."""
    if assessment.status == "draft":
        raise HTTPException(409, "Publish the assessment first.")
    if assessment.results_released_at:
        raise HTTPException(409, "The results are already released.")
    running = _attempt_count(db, assessment, AssessmentAttempt.status == "in_progress")
    if running:
        raise HTTPException(409, f"{running} student(s) are still taking this assessment. Please wait for them.")
    if not _attempt_count(db, assessment):
        raise HTTPException(409, "No student has taken this assessment yet.")
    assessment.status = "closed"
    assessment.results_released_at = utc_now()


def student_state(assessment: Assessment, attempt: AssessmentAttempt | None, now: datetime) -> str:
    """One word that tells the student's screen which button to show."""
    if attempt:
        if attempt.status == "in_progress":
            return "in_progress"
        return "completed" if assessment.results_visible else "awaiting_results"
    if assessment.status == "closed" or (assessment.available_until and assessment.available_until <= now):
        return "missed"
    if assessment.available_from and assessment.available_from > now:
        return "upcoming"
    return "available"


def list_for_student(db: Session, student: User, *filters, search: str = "") -> list[dict]:
    query = (
        select(Assessment, Course, AssessmentAttempt, Result)
        .join(Course, Course.id == Assessment.course_id)
        .outerjoin(
            AssessmentAttempt,
            (AssessmentAttempt.assessment_id == Assessment.id) & (AssessmentAttempt.student_id == student.id),
        )
        .outerjoin(Result, Result.attempt_id == AssessmentAttempt.id)
        .where(Assessment.status != "draft", *filters)
        .order_by(Assessment.id.desc())
    )
    if search:
        query = query.where(
            or_(Assessment.title.icontains(search, autoescape=True), Course.title.icontains(search, autoescape=True))
        )
    copied = (
        "id", "title", "description", "course_id", "difficulty", "question_count", "total_marks",
        "passing_marks", "duration_minutes", "available_from", "available_until",
    )
    now = utc_now()
    return [
        {field: getattr(assessment, field) for field in copied}
        | {
            "course_title": course.title,
            "state": student_state(assessment, attempt, now),
            "attempt_id": attempt.id if attempt else None,
            "percentage": result.percentage if result and assessment.results_visible else None,
        }
        for assessment, course, attempt, result in db.execute(query)
    ]


def review(db: Session, attempt_id: int) -> dict:
    """The full marked paper. Callers must check permission and release BEFORE using this."""
    this_attempt = AssessmentAttempt.id == attempt_id
    answers = db.scalars(
        select(StudentAnswer)
        .join(AssessmentAttempt, AssessmentAttempt.id == StudentAnswer.attempt_id)
        .join(
            AssessmentQuestion,
            (AssessmentQuestion.assessment_id == AssessmentAttempt.assessment_id)
            & (AssessmentQuestion.question_id == StudentAnswer.question_id),
        )
        .where(this_attempt)
        .options(
            joinedload(StudentAnswer.question).options(
                selectinload(Question.options), joinedload(Question.topic)
            )
        )
        .order_by(AssessmentQuestion.position)
    )
    return {
        "result": analytics_service.list_results(db, this_attempt)[0],
        "topics": analytics_service.topic_scores(db, this_attempt),
        "questions": [
            {
                "id": answer.question.id,
                "text": answer.question.text,
                "topic_name": answer.question.topic.name,
                "explanation": answer.question.explanation,
                "selected_option_id": answer.selected_option_id,
                "is_correct": answer.is_correct,
                "options": [
                    {"id": option.id, "text": option.text, "is_correct": option.is_correct}
                    for option in answer.question.options
                ],
            }
            for answer in answers
        ],
        "recommendations": list_recommendations(db, Recommendation.attempt_id == attempt_id),
    }
