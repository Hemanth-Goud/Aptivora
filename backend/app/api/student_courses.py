"""Student endpoints: enrolled courses and study materials."""

from typing import Literal

from fastapi import APIRouter, Depends

from app.api.deps import DbSession, StudentUser, require_role
from app.models import STUDENT, Course
from app.schemas.course import CourseDetailOut, CourseOut, MaterialOut
from app.services import access_service as access
from app.services import course_service

router = APIRouter(
    prefix="/student", tags=["Student: courses"], dependencies=[Depends(require_role(STUDENT))]
)


@router.get("/courses", response_model=list[CourseOut])
def my_courses(user: StudentUser, db: DbSession, q: str = ""):
    return course_service.list_courses(
        db, Course.id.in_(access.enrolled_course_ids(user)), search=q.strip()
    )


@router.get("/courses/{course_id}", response_model=CourseDetailOut)
def course_detail(course_id: int, user: StudentUser, db: DbSession):
    access.student_course(db, user, course_id)
    return course_service.list_courses(db, Course.id == course_id, with_topics=True)[0]


@router.get("/materials", response_model=list[MaterialOut])
def my_materials(
    user: StudentUser,
    db: DbSession,
    q: str = "",
    course_id: int | None = None,
    topic_id: int | None = None,
    kind: Literal["note", "link", "file"] | None = None,
):
    return course_service.list_materials(
        db,
        Course.id.in_(access.enrolled_course_ids(user)),
        search=q.strip(),
        course_id=course_id,
        topic_id=topic_id,
        kind=kind,
    )
