from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from app.schemas.common import ApiModel, LongText, Name, Title

CourseCode = Annotated[
    str, StringConstraints(strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z0-9-]{2,20}$")
]


class CourseCreateIn(BaseModel):
    code: CourseCode
    title: Title
    description: LongText = ""
    instructor_id: int | None = None


class CourseUpdateIn(BaseModel):
    code: CourseCode | None = None
    title: Title | None = None
    description: LongText | None = None
    instructor_id: int | None = None  # sending null removes the instructor
    is_active: bool | None = None


class CourseOut(ApiModel):
    id: int
    code: str
    title: str
    description: str
    is_active: bool
    instructor_id: int | None
    instructor_name: str | None
    student_count: int
    topic_count: int
    material_count: int
    assessment_count: int


class TopicIn(BaseModel):
    name: Name
    revision_advice: LongText = ""


class TopicOut(ApiModel):
    id: int
    name: str
    revision_advice: str


class CourseDetailOut(CourseOut):
    topics: list[TopicOut]


class EnrollIn(BaseModel):
    student_ids: list[int] = Field(min_length=1, max_length=500)


class EnrollmentOut(BaseModel):
    id: int
    student_id: int
    student_name: str
    student_email: str
    enrolled_at: datetime


class MaterialOut(BaseModel):
    id: int
    title: str
    description: str
    kind: str
    url: str | None
    file_name: str | None
    file_size: int | None
    topic_id: int
    topic_name: str
    course_id: int
    course_code: str
    course_title: str
    created_at: datetime


class MaterialDetailOut(MaterialOut):
    text_content: str | None


class MaterialUpdateIn(BaseModel):
    topic_id: int | None = None
    title: Title | None = None
    description: LongText | None = None
    text_content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50000)] | None = None
    url: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None
