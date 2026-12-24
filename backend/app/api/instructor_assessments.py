"""Instructor endpoints: dashboard, assessments and student performance."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import distinct, func, or_, select

from app.api.deps import DbSession, InstructorUser, require_role
from app.models import (
    INSTRUCTOR,
    Assessment,
    AssessmentAttempt,
    Course,
    Enrollment,
    Question,
    Recommendation,
    Result,
    Topic,
    User,
)
from app.schemas.assessment import (
    AssessmentDetailOut,
    AssessmentIn,
    AssessmentOut,
    InstructorDashboard,
    StudentProfile,
    StudentRow,
)
from app.schemas.common import Message
from app.services import access_service as access
from app.services import analytics_service, assessment_service
from app.services.activity_service import log_activity, recent_activity
from app.services.attempt_service import finish_expired_attempts
from app.services.recommendation_service import list_recommendations

router = APIRouter(
    prefix="/instructor",
    tags=["Instructor: assessments"],
    dependencies=[Depends(require_role(INSTRUCTOR)), Depends(finish_expired_attempts)],
)


@router.get("/dashboard", response_model=InstructorDashboard)
def dashboard(user: InstructorUser, db: DbSession):
    mine = Course.instructor_id == user.id
    course_ids = list(db.scalars(select(Course.id).where(mine)))
    return {
        "course_count": len(course_ids),
        "student_count": db.scalar(
            select(func.count(distinct(Enrollment.student_id))).where(Enrollment.course_id.in_(course_ids))
        ),
        "assessment_count": db.scalar(
            select(func.count(Assessment.id)).where(Assessment.course_id.in_(course_ids))
        ),
        "draft_question_count": db.scalar(
            select(func.count(Question.id))
            .join(Question.topic)
            .where(Topic.course_id.in_(course_ids), Question.status == "draft")
        ),
        "analytics": analytics_service.analytics(db, mine),
        "recent_results": analytics_service.list_results(db, mine, limit=6),
        "activity": recent_activity(db, course_ids=course_ids),
    }


# ---------- Assessments ----------

def _detail(db, assessment_id: int) -> dict:
    assessment = db.get(Assessment, assessment_id)
    return assessment_service.list_assessments(db, Assessment.id == assessment_id)[0] | {
        "question_ids": [link.question_id for link in assessment.question_links]
    }


@router.get("/assessments", response_model=list[AssessmentOut])
def list_assessments(
    user: InstructorUser,
    db: DbSession,
    q: str = "",
    course_id: int | None = None,
    status: Literal["draft", "published", "closed"] | None = None,
):
    filters = [Course.instructor_id == user.id]
    if course_id:
        filters.append(Course.id == course_id)
    if status:
        filters.append(Assessment.status == status)
    return assessment_service.list_assessments(db, *filters, search=q.strip())


@router.get("/assessments/{assessment_id}", response_model=AssessmentDetailOut)
def get_assessment(assessment_id: int, user: InstructorUser, db: DbSession):
    access.instructor_assessment(db, user, assessment_id)
    return _detail(db, assessment_id)


@router.post("/assessments", response_model=AssessmentDetailOut, status_code=201)
def create_assessment(data: AssessmentIn, user: InstructorUser, db: DbSession):
    access.instructor_course(db, user, data.course_id)
    assessment = Assessment(status="draft")
    assessment_service.save_assessment(db, assessment, data)
    log_activity(db, user, f"Created assessment “{assessment.title}”", assessment.course_id)
    db.commit()
    return _detail(db, assessment.id)


@router.put("/assessments/{assessment_id}", response_model=AssessmentDetailOut)
def update_assessment(assessment_id: int, data: AssessmentIn, user: InstructorUser, db: DbSession):
    assessment = access.instructor_assessment(db, user, assessment_id, lock=True)
    assessment_service.require_draft(assessment)
    access.instructor_course(db, user, data.course_id)
    assessment_service.save_assessment(db, assessment, data)
    db.commit()
    return _detail(db, assessment_id)


@router.post("/assessments/{assessment_id}/{action}", response_model=AssessmentDetailOut)
def change_assessment(
    assessment_id: int,
    action: Literal["publish", "unpublish", "close", "release"],
    user: InstructorUser,
    db: DbSession,
):
    assessment = access.instructor_assessment(db, user, assessment_id, lock=True)
    if action == "publish":
        assessment_service.publish(db, assessment)
    elif action == "unpublish":
        assessment_service.unpublish(db, assessment)
    elif action == "close":
        assessment_service.close(assessment)
    else:
        assessment_service.release_results(db, assessment)
    words = {
        "publish": "Published", "unpublish": "Unpublished", "close": "Closed", "release": "Released results for"
    }
    log_activity(db, user, f"{words[action]} “{assessment.title}”", assessment.course_id)
    db.commit()
    return _detail(db, assessment_id)


@router.delete("/assessments/{assessment_id}", response_model=Message)
def delete_assessment(assessment_id: int, user: InstructorUser, db: DbSession):
    assessment = access.instructor_assessment(db, user, assessment_id, lock=True)
    assessment_service.require_draft(assessment)  # a draft never has attempts
    db.delete(assessment)
    db.commit()
    return {"message": "Assessment deleted."}


# ---------- Students ----------

def _students(db, user: User, *filters) -> list[dict]:
    """Students in this instructor's courses, with averages from those courses only."""
    results = (
        select(
            AssessmentAttempt.student_id,
            func.count(Result.id).label("result_count"),
            func.avg(Result.percentage).label("average"),
        )
        .join(Result, Result.attempt_id == AssessmentAttempt.id)
        .join(Assessment, Assessment.id == AssessmentAttempt.assessment_id)
        .join(Course, Course.id == Assessment.course_id)
        .where(Course.instructor_id == user.id)
        .group_by(AssessmentAttempt.student_id)
        .subquery()
    )
    rows = db.execute(
        select(User, func.array_agg(Course.title), results.c.result_count, results.c.average)
        .join(Enrollment, Enrollment.student_id == User.id)
        .join(Course, Course.id == Enrollment.course_id)
        .outerjoin(results, results.c.student_id == User.id)
        .where(Course.instructor_id == user.id, *filters)
        .group_by(User.id, results.c.result_count, results.c.average)
        .order_by(User.full_name)
    )
    return [
        {
            "id": student.id,
            "full_name": student.full_name,
            "email": student.email,
            "courses": sorted(courses),
            "result_count": count or 0,
            "average": None if average is None else round(float(average), 1),
        }
        for student, courses, count, average in rows
    ]


@router.get("/students", response_model=list[StudentRow])
def list_students(user: InstructorUser, db: DbSession, q: str = "", course_id: int | None = None):
    filters = []
    if q.strip():
        term = q.strip()
        filters.append(
            or_(User.full_name.icontains(term, autoescape=True), User.email.icontains(term, autoescape=True))
        )
    if course_id:
        enrolled = select(Enrollment.student_id).where(Enrollment.course_id == course_id)
        filters.append(User.id.in_(enrolled))
    return _students(db, user, *filters)


@router.get("/students/{student_id}", response_model=StudentProfile)
def student_profile(student_id: int, user: InstructorUser, db: DbSession):
    students = _students(db, user, User.id == student_id)
    if not students:
        raise HTTPException(404, "This student is not in your courses.")
    scope = (Course.instructor_id == user.id, AssessmentAttempt.student_id == student_id)
    my_topics = select(Topic.id).join(Course).where(Course.instructor_id == user.id)
    return {
        "student": students[0],
        "analytics": analytics_service.analytics(db, *scope),
        "history": analytics_service.list_results(db, *scope),
        "recommendations": list_recommendations(
            db, Recommendation.student_id == student_id, Recommendation.topic_id.in_(my_topics)
        ),
    }
