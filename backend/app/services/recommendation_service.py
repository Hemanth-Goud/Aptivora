"""Learning recommendations: any topic scored below 50% gets one."""

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import Assessment, AssessmentAttempt, LearningMaterial, Recommendation, Topic

WEAK_TOPIC_LIMIT = 50  # percent


def recommendation_message(topic: Topic, percentage: float) -> str:
    advice = topic.revision_advice.strip() or (
        f"Go through the {topic.name} materials again, then retry the questions you missed."
    )
    return f"You scored {round(percentage, 1):g}% in {topic.name}. {advice}"


def list_recommendations(db: Session, *filters) -> list[dict]:
    """Recommendations plus the learning materials that belong to the same topic."""
    rows = db.scalars(
        select(Recommendation)
        .join(Recommendation.attempt)
        .join(AssessmentAttempt.assessment)
        .options(
            joinedload(Recommendation.topic).joinedload(Topic.course),
            joinedload(Recommendation.attempt).joinedload(AssessmentAttempt.assessment),
        )
        .where(*filters)
        .order_by(Recommendation.is_completed, Recommendation.topic_percentage, Recommendation.id)
    ).all()

    materials: dict[int, list] = {}
    topic_ids = {row.topic_id for row in rows}
    for material in db.scalars(select(LearningMaterial).where(LearningMaterial.topic_id.in_(topic_ids))):
        materials.setdefault(material.topic_id, []).append(
            {"id": material.id, "title": material.title, "kind": material.kind}
        )
    return [
        {
            "id": row.id,
            "topic_id": row.topic_id,
            "topic_name": row.topic.name,
            "course_id": row.topic.course_id,
            "course_title": row.topic.course.title,
            "assessment_title": row.attempt.assessment.title,
            "attempt_id": row.attempt_id,
            "topic_percentage": row.topic_percentage,
            "message": row.message,
            "is_completed": row.is_completed,
            "study_plan": row.study_plan.split("\n") if row.study_plan else [],
            "study_plan_source": row.study_plan_source,
            "materials": materials.get(row.topic_id, []),
            "created_at": row.created_at,
        }
        for row in rows
    ]


def results_visible_filter():
    """SQL version of Assessment.results_visible."""
    return Assessment.instant_results | Assessment.results_released_at.is_not(None)
