"""Instructor endpoints: assigned courses, topics and learning materials."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.exc import IntegrityError

from app.api.deps import DbSession, InstructorUser, require_role
from app.models import INSTRUCTOR, Course, LearningMaterial, Topic
from app.schemas.common import LongText, Message, Title
from app.schemas.course import CourseDetailOut, CourseOut, MaterialOut, MaterialUpdateIn, TopicIn, TopicOut
from app.services import access_service as access
from app.services import course_service
from app.services.activity_service import log_activity
from app.services.file_service import extract_text, read_upload

router = APIRouter(
    prefix="/instructor", tags=["Instructor: courses"], dependencies=[Depends(require_role(INSTRUCTOR))]
)


@router.get("/courses", response_model=list[CourseOut])
def my_courses(user: InstructorUser, db: DbSession, q: str = ""):
    return course_service.list_courses(db, Course.instructor_id == user.id, search=q.strip())


@router.get("/courses/{course_id}", response_model=CourseDetailOut)
def course_detail(course_id: int, user: InstructorUser, db: DbSession):
    access.instructor_course(db, user, course_id)
    return course_service.list_courses(db, Course.id == course_id, with_topics=True)[0]


# ---------- Topics ----------

@router.post("/courses/{course_id}/topics", response_model=TopicOut, status_code=201)
def add_topic(course_id: int, data: TopicIn, user: InstructorUser, db: DbSession):
    access.instructor_course(db, user, course_id)
    topic = Topic(course_id=course_id, **data.model_dump())
    db.add(topic)
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "This course already has a topic with that name.") from None
    return topic


@router.patch("/topics/{topic_id}", response_model=TopicOut)
def update_topic(topic_id: int, data: TopicIn, user: InstructorUser, db: DbSession):
    topic = access.instructor_topic(db, user, topic_id)
    topic.name, topic.revision_advice = data.name, data.revision_advice
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "This course already has a topic with that name.") from None
    return topic


@router.delete("/topics/{topic_id}", response_model=Message)
def delete_topic(topic_id: int, user: InstructorUser, db: DbSession):
    db.delete(access.instructor_topic(db, user, topic_id))
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "This topic has materials or questions. Remove those first.") from None
    return {"message": "Topic deleted."}


# ---------- Learning materials ----------

def _check_url(url: str) -> str:
    url = url.strip()
    if not url.lower().startswith(("http://", "https://")) or len(url) > 1000:
        raise HTTPException(422, "Enter a full web address that starts with http:// or https://")
    return url


@router.get("/materials", response_model=list[MaterialOut])
def list_materials(
    user: InstructorUser,
    db: DbSession,
    q: str = "",
    course_id: int | None = None,
    topic_id: int | None = None,
    kind: Literal["note", "link", "file"] | None = None,
):
    return course_service.list_materials(
        db, Course.instructor_id == user.id, search=q.strip(), course_id=course_id, topic_id=topic_id, kind=kind
    )


@router.post("/materials", response_model=MaterialOut, status_code=201)
def add_material(
    user: InstructorUser,
    db: DbSession,
    topic_id: Annotated[int, Form()],
    title: Annotated[Title, Form()],
    kind: Annotated[Literal["note", "link", "file"], Form()],
    description: Annotated[LongText, Form()] = "",
    text_content: Annotated[str, Form(max_length=50000)] = "",
    url: Annotated[str, Form()] = "",
    file: Annotated[UploadFile | None, File()] = None,
):
    """This endpoint takes form data instead of JSON because it can carry a file."""
    topic = access.instructor_topic(db, user, topic_id)
    material = LearningMaterial(topic_id=topic.id, title=title, description=description, kind=kind)
    if kind == "note":
        if not text_content.strip():
            raise HTTPException(422, "Write the note before saving.")
        material.text_content = text_content.strip()
    elif kind == "link":
        material.url = _check_url(url)
    else:
        if file is None:
            raise HTTPException(422, "Choose a file to upload.")
        material.file_name, material.file_data = read_upload(file)
        material.file_size = len(material.file_data)
        material.text_content = extract_text(material.file_name, material.file_data)
    db.add(material)
    log_activity(db, user, f"Added material “{title}” to {topic.course.title}", topic.course_id)
    db.commit()
    db.refresh(material)
    return course_service.material_to_dict(material)


@router.patch("/materials/{material_id}", response_model=MaterialOut)
def update_material(material_id: int, data: MaterialUpdateIn, user: InstructorUser, db: DbSession):
    material = access.readable_material(db, user, material_id)
    changes = data.model_dump(exclude_none=True)
    if "topic_id" in changes:
        access.instructor_topic(db, user, changes["topic_id"])
    if "url" in changes:
        changes["url"] = _check_url(changes["url"])
    if material.kind != "note":
        changes.pop("text_content", None)
    if material.kind != "link":
        changes.pop("url", None)
    for field, value in changes.items():
        setattr(material, field, value)
    db.commit()
    db.refresh(material)
    return course_service.material_to_dict(material)


@router.delete("/materials/{material_id}", response_model=Message)
def delete_material(material_id: int, user: InstructorUser, db: DbSession):
    db.delete(access.readable_material(db, user, material_id))
    db.commit()
    return {"message": "Material deleted."}
