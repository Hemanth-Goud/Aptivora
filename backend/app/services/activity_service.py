from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import ActivityLog, User


def log_activity(db: Session, user: User | None, message: str, course_id: int | None = None) -> None:
    """Add a line to the activity feed. The caller commits it with the action itself."""
    db.add(ActivityLog(user_id=user.id if user else None, message=message[:300], course_id=course_id))


def recent_activity(db: Session, limit: int = 8, course_ids: list[int] | None = None) -> list[dict]:
    query = select(ActivityLog).options(joinedload(ActivityLog.user))
    if course_ids is not None:
        query = query.where(ActivityLog.course_id.in_(course_ids))
    rows = db.scalars(query.order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc()).limit(limit))
    return [
        {
            "message": row.message,
            "user_name": row.user.full_name if row.user else None,
            "created_at": row.created_at,
        }
        for row in rows
    ]
