"""Student endpoints: dashboard, exams, results, progress and recommendations."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select

from app.api.deps import DbSession, StudentUser, require_role
from app.core.rate_limit import ai_requests
from app.models import STUDENT, Assessment, AssessmentAttempt, Course, Enrollment, Recommendation
from app.schemas.assessment import (
    AnswerIn,
    ExamOut,
    RecommendationOut,
    ResultRow,
    ReviewOut,
    StudentAssessmentOut,
    StudentDashboard,
    StudentProgress,
    SubmitIn,
    SubmitOut,
)
from app.schemas.common import Message
from app.services import access_service as access
from app.services import analytics_service, assessment_service, attempt_service
from app.services.ai_service import generate_study_plan
from app.services.recommendation_service import list_recommendations, results_visible_filter

router = APIRouter(
    prefix="/student",
    tags=["Student: learning"],
    dependencies=[Depends(require_role(STUDENT)), Depends(attempt_service.finish_expired_attempts)],
)


def _released(user) -> tuple:
    """Filters for 'my results that I am allowed to see'."""
    return (AssessmentAttempt.student_id == user.id, results_visible_filter())


def _my_recommendations(db, user, *filters) -> list[dict]:
    return list_recommendations(db, Recommendation.student_id == user.id, results_visible_filter(), *filters)


@router.get("/dashboard", response_model=StudentDashboard)
def dashboard(user: StudentUser, db: DbSession):
    assessments = assessment_service.list_for_student(
        db, user, Assessment.course_id.in_(access.enrolled_course_ids(user))
    )
    open_now = [item for item in assessments if item["state"] in ("available", "in_progress")]
    return {
        "course_count": db.scalar(
            select(func.count(Enrollment.id))
            .join(Course)
            .where(Enrollment.student_id == user.id, Course.is_active)
        ),
        "available_count": len(open_now),
        "completed_count": sum(item["state"] in ("completed", "awaiting_results") for item in assessments),
        "analytics": analytics_service.analytics(db, *_released(user)),
        "history": analytics_service.list_results(db, *_released(user), limit=5),
        "assessments": open_now[:4],
        "recommendations": _my_recommendations(db, user, Recommendation.is_completed.is_(False))[:3],
    }


# ---------- Taking an assessment ----------

@router.get("/assessments", response_model=list[StudentAssessmentOut])
def list_assessments(user: StudentUser, db: DbSession, q: str = "", course_id: int | None = None):
    filters = [Assessment.course_id.in_(access.enrolled_course_ids(user))]
    if course_id:
        filters.append(Assessment.course_id == course_id)
    return assessment_service.list_for_student(db, user, *filters, search=q.strip())


def _exam(db, attempt: AssessmentAttempt) -> dict:
    """The exam paper. Only ids and text are copied, never the correct answers."""
    assessment = attempt.assessment
    chosen = {answer.question_id: answer.selected_option_id for answer in attempt.answers}
    remaining = (attempt.expires_at - attempt_service.utc_now()).total_seconds()
    return {
        "attempt_id": attempt.id,
        "title": assessment.title,
        "course_title": assessment.course.title,
        "total_marks": assessment.total_marks,
        "passing_marks": assessment.passing_marks,
        "marks_per_question": assessment.marks_per_question,
        "expires_at": attempt.expires_at,
        "seconds_remaining": max(0, remaining),
        "questions": [
            {
                "id": question.id,
                "text": question.text,
                "options": [{"id": option.id, "text": option.text} for option in question.options],
                "selected_option_id": chosen.get(question.id),
            }
            for question in attempt_service.assessment_questions(db, assessment.id)
        ],
    }


@router.post("/assessments/{assessment_id}/start", response_model=ExamOut)
def start(assessment_id: int, user: StudentUser, db: DbSession):
    return _exam(db, attempt_service.start_attempt(db, user, assessment_id))


@router.get("/attempts/{attempt_id}", response_model=ExamOut)
def resume(attempt_id: int, user: StudentUser, db: DbSession):
    """Called after a page refresh. The time left comes from the database."""
    attempt = attempt_service.load_attempt(db, user, attempt_id)
    if attempt.status != "in_progress":
        raise HTTPException(409, "This assessment has already been submitted.")
    return _exam(db, attempt)


@router.put("/attempts/{attempt_id}/answer", response_model=Message)
def save_answer(attempt_id: int, data: AnswerIn, user: StudentUser, db: DbSession):
    attempt_service.save_answer(db, user, attempt_id, data)
    return {"message": "Saved"}


@router.post("/attempts/{attempt_id}/submit", response_model=SubmitOut)
def submit(attempt_id: int, data: SubmitIn, user: StudentUser, db: DbSession):
    attempt = attempt_service.submit_attempt(db, user, attempt_id, data.answers)
    visible = attempt.assessment.results_visible
    return {
        "attempt_id": attempt.id,
        "status": attempt.status,
        "results_visible": visible,
        "message": "Your result is ready."
        if visible
        else "Submitted. You can see your score after your instructor releases the results.",
    }


# ---------- Results and progress ----------

@router.get("/results", response_model=list[ResultRow])
def my_results(
    user: StudentUser, db: DbSession, q: str = "", course_id: int | None = None, passed: bool | None = None
):
    filters = [*_released(user), *analytics_service.result_filters(q, course_id, None, passed)]
    return analytics_service.list_results(db, *filters)


@router.get("/results/{attempt_id}", response_model=ReviewOut)
def my_result(attempt_id: int, user: StudentUser, db: DbSession):
    attempt = db.get(AssessmentAttempt, attempt_id)
    if attempt is None or attempt.student_id != user.id or attempt.status == "in_progress":
        raise HTTPException(404, "Result not found.")
    if not attempt.assessment.results_visible:
        raise HTTPException(403, "Your instructor has not released these results yet.")
    return assessment_service.review(db, attempt_id)


@router.get("/progress", response_model=StudentProgress)
def progress(user: StudentUser, db: DbSession, course_id: int | None = None):
    filters = [*_released(user)]
    if course_id:
        filters.append(Course.id == course_id)
    return {
        "analytics": analytics_service.analytics(db, *filters),
        "history": analytics_service.list_results(db, *filters),
    }


# ---------- Recommendations ----------

class CompletedIn(BaseModel):
    is_completed: bool


def _recommendation(db, user, recommendation_id: int) -> Recommendation:
    if not _my_recommendations(db, user, Recommendation.id == recommendation_id):
        raise HTTPException(404, "Recommendation not found.")
    return db.get(Recommendation, recommendation_id)


@router.get("/recommendations", response_model=list[RecommendationOut])
def recommendations(user: StudentUser, db: DbSession):
    return _my_recommendations(db, user)


@router.patch("/recommendations/{recommendation_id}", response_model=RecommendationOut)
def mark_recommendation(recommendation_id: int, data: CompletedIn, user: StudentUser, db: DbSession):
    _recommendation(db, user, recommendation_id).is_completed = data.is_completed
    db.commit()
    return _my_recommendations(db, user, Recommendation.id == recommendation_id)[0]


@router.post("/recommendations/{recommendation_id}/study-plan", response_model=RecommendationOut)
def make_study_plan(recommendation_id: int, user: StudentUser, db: DbSession):
    """Create a short study plan once, then reuse it."""
    recommendation = _recommendation(db, user, recommendation_id)
    if not recommendation.study_plan:
        details = _my_recommendations(db, user, Recommendation.id == recommendation_id)[0]
        advice = recommendation.topic.revision_advice
        key = str(user.id)
        ai_requests.check(key, "You have reached the hourly limit for study plans. Please try again later.")
        ai_requests.add(key)
        db.commit()  # give the database connection back while we wait for the AI
        plan, source = generate_study_plan(
            details["topic_name"],
            details["topic_percentage"],
            advice,
            [material["title"] for material in details["materials"]],
        )
        recommendation.study_plan, recommendation.study_plan_source = plan, source
        db.commit()
    return _my_recommendations(db, user, Recommendation.id == recommendation_id)[0]
