"""Reports for admins (all courses) and instructors (their own courses)."""

import csv
import io
from datetime import UTC
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func, select

from app.api.deps import AdminUser, CurrentUser, DbSession
from app.models import ADMIN, INSTRUCTOR, STUDENT, Assessment, AssessmentAttempt, Course, User
from app.schemas.assessment import AdminDashboard, Analytics, AssessmentOut, ResultRow, ReviewOut
from app.services import analytics_service, assessment_service
from app.services.activity_service import recent_activity
from app.services.attempt_service import finish_expired_attempts

router = APIRouter(tags=["Reports"], dependencies=[Depends(finish_expired_attempts)])


def staff_scope(user: CurrentUser) -> list:
    """Which results may this person see? Admin: everything. Instructor: own courses."""
    if user.role == ADMIN:
        return []
    if user.role == INSTRUCTOR:
        return [Course.instructor_id == user.id]
    raise HTTPException(403, "You do not have permission to do this.")


Scope = Annotated[list, Depends(staff_scope)]


@router.get("/admin/dashboard", response_model=AdminDashboard)
def admin_dashboard(admin: AdminUser, db: DbSession):
    def count(model, *filters):
        return db.scalar(select(func.count(model.id)).where(*filters))

    return {
        "student_count": count(User, User.role == STUDENT),
        "instructor_count": count(User, User.role == INSTRUCTOR),
        "course_count": count(Course),
        "assessment_count": count(Assessment),
        "analytics": analytics_service.analytics(db),
        "activity": recent_activity(db),
    }


@router.get("/reports/assessments", response_model=list[AssessmentOut])
def assessments(
    scope: Scope,
    db: DbSession,
    q: str = "",
    course_id: int | None = None,
    status: Literal["draft", "published", "closed"] | None = None,
):
    filters = [*scope]
    if course_id:
        filters.append(Course.id == course_id)
    if status:
        filters.append(Assessment.status == status)
    return assessment_service.list_assessments(db, *filters, search=q.strip())


def report_filters(
    scope: Scope,
    q: str = "",
    course_id: int | None = None,
    assessment_id: int | None = None,
    passed: bool | None = None,
) -> list:
    return [*scope, *analytics_service.result_filters(q, course_id, assessment_id, passed)]


Filters = Annotated[list, Depends(report_filters)]


@router.get("/reports/results", response_model=list[ResultRow])
def results(filters: Filters, db: DbSession):
    return analytics_service.list_results(db, *filters)


@router.get("/reports/analytics", response_model=Analytics)
def analytics(filters: Filters, db: DbSession):
    return analytics_service.analytics(db, *filters)


def _safe_cell(value):
    """A cell starting with = + - @ would run as a formula in Excel, so make it plain text."""
    if isinstance(value, str) and value.startswith(("=", "+", "-", "@", "\t", "\r")):
        return "'" + value
    return value


@router.get("/reports/results/export")
def export_results(filters: Filters, db: DbSession):
    """Download the filtered results as a CSV file that opens in Excel."""
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        ["Student", "Email", "Course", "Assessment", "Score", "Total", "Percentage", "Result", "Submitted (UTC)"]
    )
    for row in analytics_service.list_results(db, *filters):
        writer.writerow(
            [
                _safe_cell(row["student_name"]),
                _safe_cell(row["student_email"]),
                _safe_cell(row["course_title"]),
                _safe_cell(row["assessment_title"]),
                row["score"],
                row["total_marks"],
                row["percentage"],
                "Pass" if row["passed"] else "Fail",
                row["submitted_at"].astimezone(UTC).strftime("%Y-%m-%d %H:%M"),
            ]
        )
    return Response(
        "\ufeff" + buffer.getvalue(),  # the first character tells Excel the file is UTF-8
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="aptivora-results.csv"'},
    )


@router.get("/reports/results/{attempt_id}", response_model=ReviewOut)
def result_detail(attempt_id: int, scope: Scope, db: DbSession):
    if not analytics_service.list_results(db, AssessmentAttempt.id == attempt_id, *scope):
        raise HTTPException(404, "Result not found.")
    return assessment_service.review(db, attempt_id)
