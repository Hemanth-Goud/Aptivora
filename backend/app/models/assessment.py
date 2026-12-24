from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base, TimestampMixin
from app.models.course import Course, Topic
from app.models.question import Question, QuestionOption
from app.models.user import User


class Assessment(TimestampMixin, Base):
    __tablename__ = "assessments"
    __table_args__ = (
        CheckConstraint("status IN ('draft', 'published', 'closed')", name="ck_assessment_status"),
        CheckConstraint("duration_minutes BETWEEN 1 AND 300", name="ck_assessment_duration"),
        CheckConstraint("question_count BETWEEN 1 AND 100", name="ck_assessment_question_count"),
        CheckConstraint(
            "passing_marks BETWEEN 1 AND question_count * marks_per_question", name="ck_assessment_passing"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id", ondelete="RESTRICT"), index=True)
    title: Mapped[str] = mapped_column(String(150))
    description: Mapped[str] = mapped_column(Text, default="")
    difficulty: Mapped[str] = mapped_column(String(10), default="mixed")
    question_count: Mapped[int] = mapped_column(Integer)
    marks_per_question: Mapped[int] = mapped_column(Integer, default=1)
    passing_marks: Mapped[int] = mapped_column(Integer)
    duration_minutes: Mapped[int] = mapped_column(Integer)
    available_from: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    available_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(10), default="draft", index=True)
    # True = practice quiz: each student sees the result right after submitting.
    instant_results: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    results_released_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    course: Mapped[Course] = relationship()
    question_links: Mapped[list["AssessmentQuestion"]] = relationship(
        order_by="AssessmentQuestion.position", cascade="all, delete-orphan"
    )

    @property
    def total_marks(self) -> int:
        return self.question_count * self.marks_per_question

    @property
    def results_visible(self) -> bool:
        """May students see scores and correct answers yet?"""
        return self.instant_results or self.results_released_at is not None


class AssessmentQuestion(Base):
    """Which questions are in which assessment, and in what order."""

    __tablename__ = "assessment_questions"

    assessment_id: Mapped[int] = mapped_column(
        ForeignKey("assessments.id", ondelete="CASCADE"), primary_key=True
    )
    question_id: Mapped[int] = mapped_column(
        ForeignKey("questions.id", ondelete="RESTRICT"), primary_key=True, index=True
    )
    position: Mapped[int] = mapped_column(Integer)

    question: Mapped[Question] = relationship()


class AssessmentAttempt(Base):
    """One student's sitting of one assessment. started_at and expires_at drive the timer."""

    __tablename__ = "assessment_attempts"
    __table_args__ = (
        # Database safeguard: one attempt per student per assessment.
        UniqueConstraint("assessment_id", "student_id", name="uq_attempt_assessment_student"),
        CheckConstraint("status IN ('in_progress', 'submitted', 'expired')", name="ck_attempt_status"),
        Index("ix_attempt_status_expires", "status", "expires_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    assessment_id: Mapped[int] = mapped_column(ForeignKey("assessments.id", ondelete="RESTRICT"))
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # submitted = student pressed Submit; expired = time ran out and the server submitted it.
    status: Mapped[str] = mapped_column(String(15), default="in_progress")

    assessment: Mapped[Assessment] = relationship()
    student: Mapped[User] = relationship()
    answers: Mapped[list["StudentAnswer"]] = relationship(cascade="all, delete-orphan")
    result: Mapped["Result | None"] = relationship(back_populates="attempt", uselist=False)


class StudentAnswer(Base):
    __tablename__ = "student_answers"
    __table_args__ = (UniqueConstraint("attempt_id", "question_id", name="uq_answer_attempt_question"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    attempt_id: Mapped[int] = mapped_column(ForeignKey("assessment_attempts.id", ondelete="CASCADE"))
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id", ondelete="RESTRICT"), index=True)
    selected_option_id: Mapped[int | None] = mapped_column(
        ForeignKey("question_options.id", ondelete="RESTRICT")
    )
    # Filled in by the server when it grades the attempt.
    is_correct: Mapped[bool | None] = mapped_column(Boolean)

    question: Mapped[Question] = relationship()
    selected_option: Mapped[QuestionOption | None] = relationship()


class Result(Base):
    __tablename__ = "results"

    id: Mapped[int] = mapped_column(primary_key=True)
    # unique = an attempt can be graded only once
    attempt_id: Mapped[int] = mapped_column(
        ForeignKey("assessment_attempts.id", ondelete="CASCADE"), unique=True
    )
    score: Mapped[int] = mapped_column(Integer)
    total_marks: Mapped[int] = mapped_column(Integer)
    percentage: Mapped[float] = mapped_column(Numeric(5, 2, asdecimal=False))
    passed: Mapped[bool] = mapped_column(Boolean)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    attempt: Mapped[AssessmentAttempt] = relationship(back_populates="result")


class Recommendation(Base):
    """Created when a student scores below 50% in one topic of one attempt."""

    __tablename__ = "recommendations"
    __table_args__ = (UniqueConstraint("attempt_id", "topic_id", name="uq_recommendation_attempt_topic"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    attempt_id: Mapped[int] = mapped_column(ForeignKey("assessment_attempts.id", ondelete="CASCADE"))
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    topic_id: Mapped[int] = mapped_column(ForeignKey("topics.id", ondelete="RESTRICT"), index=True)
    topic_percentage: Mapped[float] = mapped_column(Numeric(5, 2, asdecimal=False))
    message: Mapped[str] = mapped_column(Text)
    is_completed: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    # Optional extra: a short study plan, and whether Gemini or a fixed template wrote it.
    study_plan: Mapped[str | None] = mapped_column(Text)
    study_plan_source: Mapped[str | None] = mapped_column(String(15))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    topic: Mapped[Topic] = relationship()
    attempt: Mapped[AssessmentAttempt] = relationship()
