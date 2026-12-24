"""Import every model here so SQLAlchemy and Alembic know about all tables."""

from app.models.assessment import (
    Assessment,
    AssessmentAttempt,
    AssessmentQuestion,
    Recommendation,
    Result,
    StudentAnswer,
)
from app.models.course import Course, Enrollment, LearningMaterial, Topic
from app.models.question import Question, QuestionOption
from app.models.user import ADMIN, INSTRUCTOR, STUDENT, ActivityLog, RevokedToken, User

__all__ = [
    "ADMIN", "INSTRUCTOR", "STUDENT", "ActivityLog", "Assessment", "AssessmentAttempt",
    "AssessmentQuestion", "Course", "Enrollment", "LearningMaterial", "Question", "QuestionOption",
    "Recommendation", "Result", "RevokedToken", "StudentAnswer", "Topic", "User",
]
