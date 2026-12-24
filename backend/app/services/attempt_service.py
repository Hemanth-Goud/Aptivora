"""The exam engine: start, save, submit, grade.

The server is always right. The browser shows a countdown, but only expires_at in
the database decides when time is up, and only the server calculates scores.
"""

from collections import defaultdict
from datetime import datetime, timedelta
from typing import Annotated

from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.database.session import get_db, utc_now
from app.models import (
    Assessment,
    AssessmentAttempt,
    AssessmentQuestion,
    Question,
    Recommendation,
    Result,
    StudentAnswer,
    User,
)
from app.schemas.assessment import AnswerIn
from app.services.access_service import enrolled_course_ids
from app.services.activity_service import log_activity
from app.services.recommendation_service import WEAK_TOPIC_LIMIT, recommendation_message

# An automatic submit leaves the browser at zero and needs a moment to arrive.
GRACE = timedelta(seconds=5)


# ---------- Starting ----------

def check_can_start(assessment: Assessment | None, now: datetime) -> None:
    if assessment is None or assessment.status == "draft":
        raise HTTPException(404, "Assessment not found.")
    if assessment.status == "closed" or assessment.results_released_at:
        raise HTTPException(409, "This assessment is closed.")
    if assessment.available_from and now < assessment.available_from:
        raise HTTPException(409, "This assessment has not opened yet.")
    if assessment.available_until and now >= assessment.available_until:
        raise HTTPException(409, "The deadline for this assessment has passed.")


def start_attempt(db: Session, student: User, assessment_id: int) -> AssessmentAttempt:
    """Create the attempt, or return the running one. Refreshing never restarts the timer."""
    # The shared lock stops an instructor from closing or unpublishing in the same instant.
    assessment = db.scalar(
        select(Assessment)
        .where(Assessment.id == assessment_id, Assessment.course_id.in_(enrolled_course_ids(student)))
        .with_for_update(read=True, of=Assessment)
    )
    if assessment is None:
        raise HTTPException(403, "This assessment is not in one of your enrolled courses.")

    find_existing = select(AssessmentAttempt).where(
        AssessmentAttempt.assessment_id == assessment_id, AssessmentAttempt.student_id == student.id
    )
    existing = db.scalar(find_existing)
    if existing is None:
        now = utc_now()
        check_can_start(assessment, now)
        expires_at = now + timedelta(minutes=assessment.duration_minutes)
        if assessment.available_until:
            expires_at = min(expires_at, assessment.available_until)
        attempt = AssessmentAttempt(
            assessment_id=assessment_id, student_id=student.id, started_at=now, expires_at=expires_at
        )
        db.add(attempt)
        try:
            db.commit()
            return attempt
        except IntegrityError:  # a double click: the unique rule kept only the first attempt
            db.rollback()
            existing = db.scalar(find_existing)
    if existing.status != "in_progress":
        raise HTTPException(409, "You have already submitted this assessment.")
    return existing


# ---------- Answering ----------

def load_attempt(db: Session, student: User, attempt_id: int, lock: bool = False) -> AssessmentAttempt:
    query = (
        select(AssessmentAttempt)
        .join(AssessmentAttempt.assessment)
        .where(
            AssessmentAttempt.id == attempt_id,
            AssessmentAttempt.student_id == student.id,
            Assessment.course_id.in_(enrolled_course_ids(student)),
        )
    )
    if lock:  # a second request for the same attempt waits here until the first one finishes
        query = query.with_for_update(of=AssessmentAttempt)
    attempt = db.scalar(query)
    if attempt is None:
        raise HTTPException(404, "Attempt not found.")
    return attempt


def assessment_questions(db: Session, assessment_id: int) -> list[Question]:
    return list(
        db.scalars(
            select(Question)
            .join(AssessmentQuestion, AssessmentQuestion.question_id == Question.id)
            .where(AssessmentQuestion.assessment_id == assessment_id)
            .options(selectinload(Question.options), selectinload(Question.topic))
            .order_by(AssessmentQuestion.position)
        )
    )


def _store_answers(db: Session, attempt: AssessmentAttempt, answers: list[AnswerIn]) -> None:
    """Save choices after checking that each question and option belongs to this exam."""
    allowed = {
        question.id: {option.id for option in question.options}
        for question in assessment_questions(db, attempt.assessment_id)
    }
    saved = {answer.question_id: answer for answer in attempt.answers}
    for item in answers:
        if item.question_id not in allowed:
            raise HTTPException(400, "That question is not part of this assessment.")
        if item.option_id is not None and item.option_id not in allowed[item.question_id]:
            raise HTTPException(400, "That option does not belong to the question.")
        if item.question_id not in saved:
            saved[item.question_id] = StudentAnswer(question_id=item.question_id)
            attempt.answers.append(saved[item.question_id])
        saved[item.question_id].selected_option_id = item.option_id


def save_answer(db: Session, student: User, attempt_id: int, answer: AnswerIn) -> None:
    attempt = load_attempt(db, student, attempt_id, lock=True)
    if attempt.status != "in_progress":
        raise HTTPException(409, "This assessment has already been submitted.")
    if utc_now() >= attempt.expires_at:
        raise HTTPException(409, "Time is up. No more answers can be saved.")
    _store_answers(db, attempt, [answer])
    db.commit()


def submit_attempt(db: Session, student: User, attempt_id: int, answers: list[AnswerIn]) -> AssessmentAttempt:
    attempt = load_attempt(db, student, attempt_id, lock=True)
    if attempt.status != "in_progress":
        raise HTTPException(409, "This assessment has already been submitted.")
    now = utc_now()
    if now <= attempt.expires_at + GRACE:
        _store_answers(db, attempt, answers)
    # After the grace time, new answers are ignored and only the saved ones are graded.
    grade_attempt(db, attempt, expired=now >= attempt.expires_at)
    log_activity(db, student, f"Submitted “{attempt.assessment.title}”", attempt.assessment.course_id)
    db.commit()
    return attempt


# ---------- Grading ----------

def grade_attempt(db: Session, attempt: AssessmentAttempt, expired: bool) -> Result:
    """Mark every question, save the result, and add recommendations for weak topics."""
    assessment = attempt.assessment
    questions = assessment_questions(db, assessment.id)
    saved = {answer.question_id: answer for answer in attempt.answers}
    per_topic = defaultdict(lambda: [0, 0])  # topic -> [correct, total]

    for question in questions:
        answer = saved.get(question.id)
        if answer is None:  # unanswered questions count as wrong
            answer = StudentAnswer(question_id=question.id)
            attempt.answers.append(answer)
        correct_id = next(option.id for option in question.options if option.is_correct)
        answer.is_correct = answer.selected_option_id == correct_id
        per_topic[question.topic][0] += answer.is_correct
        per_topic[question.topic][1] += 1

    score = sum(correct for correct, _ in per_topic.values()) * assessment.marks_per_question
    result = Result(
        score=score,
        total_marks=assessment.total_marks,
        percentage=round(100 * score / assessment.total_marks, 2),
        passed=score >= assessment.passing_marks,
    )
    attempt.result = result
    attempt.status = "expired" if expired else "submitted"
    attempt.submitted_at = min(utc_now(), attempt.expires_at)

    for topic, (correct, total) in per_topic.items():
        percentage = round(100 * correct / total, 2)
        if percentage < WEAK_TOPIC_LIMIT:
            db.add(
                Recommendation(
                    attempt_id=attempt.id,
                    student_id=attempt.student_id,
                    topic_id=topic.id,
                    topic_percentage=percentage,
                    message=recommendation_message(topic, percentage),
                )
            )
    return result


def finish_expired_attempts(db: Annotated[Session, Depends(get_db)]) -> None:
    """Grade exams whose time ran out while the student's browser was closed.

    This runs before pages that show results, so no background timer is needed
    (free hosting puts the server to sleep, which would stop such a timer).
    """
    attempts = db.scalars(
        select(AssessmentAttempt)
        .where(AssessmentAttempt.status == "in_progress", AssessmentAttempt.expires_at < utc_now() - GRACE)
        .with_for_update(skip_locked=True)
    ).all()
    for attempt in attempts:
        grade_attempt(db, attempt, expired=True)
    db.commit()
