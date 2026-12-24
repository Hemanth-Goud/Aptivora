"""Shared reading functions for courses and learning materials."""

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, contains_eager, selectinload

from app.models import Assessment, Course, Enrollment, LearningMaterial, Topic, User


def _count(model, *joins_and_filters):
    query = select(func.count(model.id))
    return query.where(*joins_and_filters).correlate(Course).scalar_subquery()


def list_courses(db: Session, *filters, search: str = "", with_topics: bool = False) -> list[dict]:
    """Courses with their counts, all fetched in one query."""
    query = (
        select(
            Course,
            User.full_name,
            _count(Enrollment, Enrollment.course_id == Course.id),
            _count(Topic, Topic.course_id == Course.id),
            _count(LearningMaterial, LearningMaterial.topic_id == Topic.id, Topic.course_id == Course.id),
            _count(Assessment, Assessment.course_id == Course.id),
        )
        .outerjoin(User, User.id == Course.instructor_id)
        .where(*filters)
        .order_by(Course.title)
    )
    if with_topics:
        query = query.options(selectinload(Course.topics))
    if search:
        query = query.where(
            or_(
                Course.title.icontains(search, autoescape=True),
                Course.code.icontains(search, autoescape=True),
                User.full_name.icontains(search, autoescape=True),
            )
        )
    courses = []
    for course, instructor_name, students, topics, materials, assessments in db.execute(query):
        item = {
            "id": course.id,
            "code": course.code,
            "title": course.title,
            "description": course.description,
            "is_active": course.is_active,
            "instructor_id": course.instructor_id,
            "instructor_name": instructor_name,
            "student_count": students,
            "topic_count": topics,
            "material_count": materials,
            "assessment_count": assessments,
        }
        if with_topics:
            item["topics"] = course.topics
        courses.append(item)
    return courses


def material_to_dict(material: LearningMaterial) -> dict:
    topic = material.topic
    return {
        "id": material.id,
        "title": material.title,
        "description": material.description,
        "kind": material.kind,
        "url": material.url,
        "file_name": material.file_name,
        "file_size": material.file_size,
        "topic_id": topic.id,
        "topic_name": topic.name,
        "course_id": topic.course.id,
        "course_code": topic.course.code,
        "course_title": topic.course.title,
        "created_at": material.created_at,
    }


def list_materials(
    db: Session,
    *filters,
    search: str = "",
    course_id: int | None = None,
    topic_id: int | None = None,
    kind: str | None = None,
) -> list[dict]:
    query = (
        select(LearningMaterial)
        .join(LearningMaterial.topic)
        .join(Topic.course)
        .options(contains_eager(LearningMaterial.topic).contains_eager(Topic.course))
        .where(*filters)
        .order_by(Course.title, Topic.id, LearningMaterial.id)
    )
    if search:
        query = query.where(
            or_(
                LearningMaterial.title.icontains(search, autoescape=True),
                LearningMaterial.description.icontains(search, autoescape=True),
                Topic.name.icontains(search, autoescape=True),
            )
        )
    if course_id:
        query = query.where(Course.id == course_id)
    if topic_id:
        query = query.where(Topic.id == topic_id)
    if kind:
        query = query.where(LearningMaterial.kind == kind)
    return [material_to_dict(material) for material in db.scalars(query)]
