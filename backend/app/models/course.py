from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    LargeBinary,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, deferred, mapped_column, relationship

from app.database.session import Base, TimestampMixin
from app.models.user import User


class Course(TimestampMixin, Base):
    __tablename__ = "courses"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True)
    title: Mapped[str] = mapped_column(String(150))
    description: Mapped[str] = mapped_column(Text, default="")
    instructor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")

    instructor: Mapped[User | None] = relationship()
    topics: Mapped[list["Topic"]] = relationship(back_populates="course", order_by="Topic.id")


class Enrollment(Base):
    """Links a student to a course. The same pair can exist only once."""

    __tablename__ = "enrollments"
    __table_args__ = (UniqueConstraint("student_id", "course_id", name="uq_enrollment_student_course"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id", ondelete="CASCADE"), index=True)
    enrolled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    student: Mapped[User] = relationship()
    course: Mapped[Course] = relationship()


class Topic(TimestampMixin, Base):
    __tablename__ = "topics"
    __table_args__ = (UniqueConstraint("course_id", "name", name="uq_topic_course_name"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(120))
    # Shown to students who score below 50% in this topic.
    revision_advice: Mapped[str] = mapped_column(Text, default="")

    course: Mapped[Course] = relationship(back_populates="topics")


class LearningMaterial(TimestampMixin, Base):
    """Study material: written notes, a web link, or an uploaded file.

    Uploaded bytes are kept in the database because free hosting deletes files
    from the server's disk whenever it restarts.
    """

    __tablename__ = "learning_materials"
    __table_args__ = (CheckConstraint("kind IN ('note', 'link', 'file')", name="ck_material_kind"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    topic_id: Mapped[int] = mapped_column(ForeignKey("topics.id", ondelete="RESTRICT"), index=True)
    title: Mapped[str] = mapped_column(String(150))
    description: Mapped[str] = mapped_column(Text, default="")
    kind: Mapped[str] = mapped_column(String(10))
    # The note itself, or the text read from an uploaded file (used by the AI generator).
    text_content: Mapped[str | None] = deferred(mapped_column(Text))
    url: Mapped[str | None] = mapped_column(String(1000))
    file_name: Mapped[str | None] = mapped_column(String(255))
    file_size: Mapped[int | None] = mapped_column(Integer)
    # "deferred" = only loaded when asked for, so lists stay fast.
    file_data: Mapped[bytes | None] = deferred(mapped_column(LargeBinary))

    topic: Mapped[Topic] = relationship()
