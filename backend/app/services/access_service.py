"""Ownership checks: may THIS user touch THIS record?

A role check alone is not enough. An instructor must not open another
instructor's course, and a student must not open a course they did not join.
"""

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    INSTRUCTOR,
    STUDENT,
    Assessment,
    Course,
    Enrollment,
    LearningMaterial,
    Question,
    Topic,
    User,
)


def instructor_course(db: Session, user: User, course_id: int) -> Course:
    course = db.get(Course, course_id)
    if course is None or course.instructor_id != user.id:
        raise HTTPException(404, "Course not found among your assigned courses.")
    return course


def instructor_topic(db: Session, user: User, topic_id: int) -> Topic:
    topic = db.get(Topic, topic_id)
    if topic is None or topic.course.instructor_id != user.id:
        raise HTTPException(404, "Topic not found in your courses.")
    return topic


def instructor_question(db: Session, user: User, question_id: int) -> Question:
    question = db.get(Question, question_id)
    if question is None or question.topic.course.instructor_id != user.id:
        raise HTTPException(404, "Question not found in your courses.")
    return question


def instructor_assessment(db: Session, user: User, assessment_id: int, lock: bool = False) -> Assessment:
    """lock=True makes other requests wait, so two clicks cannot change it at the same time."""
    assessment = db.get(Assessment, assessment_id, with_for_update=lock or None)
    if assessment is None or assessment.course.instructor_id != user.id:
        raise HTTPException(404, "Assessment not found in your courses.")
    return assessment


def enrolled_course_ids(student: User):
    """A sub-query with the ids of active courses this student has joined."""
    return (
        select(Enrollment.course_id)
        .join(Course)
        .where(Enrollment.student_id == student.id, Course.is_active)
    )


def student_course(db: Session, student: User, course_id: int) -> Course:
    course = db.scalar(select(Course).where(Course.id == course_id, Course.id.in_(enrolled_course_ids(student))))
    if course is None:
        raise HTTPException(403, "You can only open courses you are enrolled in.")
    return course


def readable_material(db: Session, user: User, material_id: int) -> LearningMaterial:
    """Materials are shared by two roles, so the rule depends on who is asking."""
    material = db.get(LearningMaterial, material_id)
    if material is None:
        raise HTTPException(404, "Learning material not found.")
    course = material.topic.course
    if user.role == STUDENT:
        student_course(db, user, course.id)
    elif user.role == INSTRUCTOR and course.instructor_id != user.id:
        raise HTTPException(404, "Learning material not found.")
    return material
