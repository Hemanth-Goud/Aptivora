"""Every number on every dashboard is calculated here, from saved results.

Callers pass filters such as `Course.instructor_id == user.id` to choose whose
results are counted, so one set of queries serves all three roles.
"""

from sqlalchemy import Integer, Select, cast, func, or_, select
from sqlalchemy.orm import Session

from app.models import Assessment, AssessmentAttempt, Course, Question, Result, StudentAnswer, Topic, User

REPORT_TIME_ZONE = "Asia/Kolkata"  # decides which day a result belongs to in the trend chart


def _from_results(*columns) -> Select:
    """Result -> attempt -> assessment -> course: the path every report follows."""
    return (
        select(*columns)
        .select_from(Result)
        .join(AssessmentAttempt, AssessmentAttempt.id == Result.attempt_id)
        .join(Assessment, Assessment.id == AssessmentAttempt.assessment_id)
        .join(Course, Course.id == Assessment.course_id)
        .join(User, User.id == AssessmentAttempt.student_id)
    )


def _percent(value) -> float | None:
    return None if value is None else round(float(value), 1)


def summary(db: Session, *filters) -> dict:
    average, pass_rate, count = db.execute(
        _from_results(
            func.avg(Result.percentage), func.avg(cast(Result.passed, Integer)) * 100, func.count(Result.id)
        ).where(*filters)
    ).one()
    return {"average": _percent(average), "pass_rate": _percent(pass_rate), "result_count": count}


def course_scores(db: Session, *filters) -> list[dict]:
    rows = db.execute(
        _from_results(Course.id, Course.title, func.avg(Result.percentage), func.count(Result.id))
        .where(*filters)
        .group_by(Course.id)
        .order_by(Course.title)
    )
    return [
        {"course_id": course_id, "course_title": title, "average": _percent(average), "result_count": count}
        for course_id, title, average, count in rows
    ]


def topic_scores(db: Session, *filters) -> list[dict]:
    """Correct answers divided by all questions, for each topic. Weakest first."""
    correct = func.sum(cast(StudentAnswer.is_correct, Integer))
    total = func.count(StudentAnswer.id)
    rows = db.execute(
        _from_results(Topic.id, Topic.name, Course.title, correct, total)
        .join(StudentAnswer, StudentAnswer.attempt_id == AssessmentAttempt.id)
        .join(Question, Question.id == StudentAnswer.question_id)
        .join(Topic, Topic.id == Question.topic_id)
        .where(*filters)
        .group_by(Topic.id, Course.title)
    )
    scores = [
        {
            "topic_id": topic_id,
            "topic_name": name,
            "course_title": course,
            "correct": right,
            "total": asked,
            "percentage": round(100 * right / asked, 1),
        }
        for topic_id, name, course, right, asked in rows
    ]
    return sorted(scores, key=lambda item: (item["percentage"], item["topic_name"]))


def score_trend(db: Session, *filters) -> list[dict]:
    """Average score for each day that has results."""
    day = func.date(func.timezone(REPORT_TIME_ZONE, AssessmentAttempt.submitted_at)).label("day")
    rows = db.execute(
        _from_results(day, func.avg(Result.percentage), func.count(Result.id))
        .where(*filters)
        .group_by(day)
        .order_by(day)
    )
    return [
        {"label": date.strftime("%d %b"), "average": _percent(average), "result_count": count}
        for date, average, count in rows
    ]


def analytics(db: Session, *filters) -> dict:
    return {
        "summary": summary(db, *filters),
        "courses": course_scores(db, *filters),
        "topics": topic_scores(db, *filters),
        "trend": score_trend(db, *filters),
    }


def list_results(db: Session, *filters, limit: int | None = None) -> list[dict]:
    """Newest results first."""
    rows = db.execute(
        _from_results(Result, AssessmentAttempt, Assessment, Course, User)
        .where(*filters)
        .order_by(AssessmentAttempt.submitted_at.desc(), Result.id.desc())
        .limit(limit)
    )
    return [
        {
            "attempt_id": attempt.id,
            "student_id": student.id,
            "student_name": student.full_name,
            "student_email": student.email,
            "assessment_id": assessment.id,
            "assessment_title": assessment.title,
            "course_id": course.id,
            "course_title": course.title,
            "score": result.score,
            "total_marks": result.total_marks,
            "percentage": result.percentage,
            "passed": result.passed,
            "status": attempt.status,
            "submitted_at": attempt.submitted_at,
            "results_visible": assessment.results_visible,
        }
        for result, attempt, assessment, course, student in rows
    ]


def result_filters(
    q: str, course_id: int | None, assessment_id: int | None, passed: bool | None
) -> list:
    """Turn the search box and drop-downs of a results page into database filters."""
    filters = []
    if q.strip():
        term = q.strip()
        filters.append(
            or_(
                User.full_name.icontains(term, autoescape=True),
                User.email.icontains(term, autoescape=True),
                Assessment.title.icontains(term, autoescape=True),
            )
        )
    if course_id:
        filters.append(Course.id == course_id)
    if assessment_id:
        filters.append(Assessment.id == assessment_id)
    if passed is not None:
        filters.append(Result.passed == passed)
    return filters
