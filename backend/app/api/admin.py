"""Admin endpoints: people, courses and enrollments."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError

from app.api.deps import AdminUser, DbSession, require_role
from app.core.config import get_settings
from app.core.security import hash_password
from app.models import ADMIN, INSTRUCTOR, STUDENT, Course, Enrollment, User
from app.schemas.common import Message
from app.schemas.course import CourseCreateIn, CourseOut, CourseUpdateIn, EnrollIn, EnrollmentOut
from app.schemas.user import UserCreateIn, UserListItem, UserUpdateIn
from app.services import course_service
from app.services.activity_service import log_activity

# The dependency here protects EVERY endpoint in this file.
router = APIRouter(prefix="/admin", tags=["Admin"], dependencies=[Depends(require_role(ADMIN))])


# ---------- People ----------

def _user_query():
    enrolled = select(func.count(Enrollment.id)).where(Enrollment.student_id == User.id).scalar_subquery()
    assigned = select(func.count(Course.id)).where(Course.instructor_id == User.id).scalar_subquery()
    return select(User, (enrolled + assigned).label("course_count"))


def _user_item(user: User, course_count: int) -> dict:
    fields = ("id", "full_name", "email", "role", "is_active", "is_demo", "created_at")
    return {field: getattr(user, field) for field in fields} | {"course_count": course_count}


def _managed_user(db, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None or user.role == ADMIN:
        raise HTTPException(404, "Student or instructor not found.")
    return user


@router.get("/users", response_model=list[UserListItem])
def list_users(
    db: DbSession,
    role: Literal["student", "instructor"],
    q: str = "",
    is_active: bool | None = None,
    course_id: int | None = None,
):
    query = _user_query().where(User.role == role).order_by(User.full_name)
    if q.strip():
        term = q.strip()
        query = query.where(
            or_(User.full_name.icontains(term, autoescape=True), User.email.icontains(term, autoescape=True))
        )
    if is_active is not None:
        query = query.where(User.is_active == is_active)
    if course_id:
        enrolled = select(Enrollment.student_id).where(Enrollment.course_id == course_id)
        teaching = select(Course.instructor_id).where(Course.id == course_id)
        query = query.where(User.id.in_(enrolled if role == STUDENT else teaching))
    return [_user_item(user, count) for user, count in db.execute(query)]


@router.post("/users", response_model=UserListItem, status_code=201)
def create_user(data: UserCreateIn, admin: AdminUser, db: DbSession):
    user = User(
        full_name=data.full_name,
        email=data.email,
        password_hash=hash_password(data.password),
        role=data.role,
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        raise HTTPException(409, "An account with this email already exists.") from None
    log_activity(db, admin, f"Added {data.role} {user.full_name}")
    db.commit()
    db.refresh(user)
    return _user_item(user, 0)


@router.patch("/users/{user_id}", response_model=UserListItem)
def update_user(user_id: int, data: UserUpdateIn, admin: AdminUser, db: DbSession):
    user = _managed_user(db, user_id)
    changes = data.model_dump(exclude_none=True)
    if user.is_demo and get_settings().protect_demo_accounts:
        blocked = {"password", "email", "is_active"}
        if any(field in blocked and value != getattr(user, field, None) for field, value in changes.items()):
            raise HTTPException(403, "This is a shared demo account, so its login details are locked.")

    password = changes.pop("password", None)
    if password:
        user.password_hash = hash_password(password)
        user.token_version += 1
    status_changed = "is_active" in changes and changes["is_active"] != user.is_active
    for field, value in changes.items():
        setattr(user, field, value)

    action = "Updated"
    if status_changed:
        action = "Activated" if user.is_active else "Deactivated"
    log_activity(db, admin, f"{action} {user.role} {user.full_name}")
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "Another account already uses this email.") from None
    return _user_item(*db.execute(_user_query().where(User.id == user_id)).one())


@router.delete("/users/{user_id}", response_model=Message)
def delete_user(user_id: int, admin: AdminUser, db: DbSession):
    """Delete only people with no academic records. Others should be deactivated."""
    user = _managed_user(db, user_id)
    if user.is_demo and get_settings().protect_demo_accounts:
        raise HTTPException(403, "Shared demo accounts cannot be deleted.")
    name, role = user.full_name, user.role
    db.delete(user)
    try:
        db.flush()
    except IntegrityError:
        raise HTTPException(
            409, f"{name} has courses or results, so deleting would lose records. Deactivate the account instead."
        ) from None
    log_activity(db, admin, f"Deleted {role} {name}")
    db.commit()
    return {"message": f"{name} was deleted."}


# ---------- Courses ----------

def _check_instructor(db, instructor_id: int | None) -> None:
    if instructor_id is None:
        return
    instructor = db.get(User, instructor_id)
    if instructor is None or instructor.role != INSTRUCTOR or not instructor.is_active:
        raise HTTPException(400, "Please choose an active instructor.")


def _course(db, course_id: int) -> Course:
    course = db.get(Course, course_id)
    if course is None:
        raise HTTPException(404, "Course not found.")
    return course


@router.get("/courses", response_model=list[CourseOut])
def list_courses(
    db: DbSession, q: str = "", is_active: bool | None = None, instructor_id: int | None = None
):
    filters = []
    if is_active is not None:
        filters.append(Course.is_active == is_active)
    if instructor_id:
        filters.append(Course.instructor_id == instructor_id)
    return course_service.list_courses(db, *filters, search=q.strip())


@router.post("/courses", response_model=CourseOut, status_code=201)
def create_course(data: CourseCreateIn, admin: AdminUser, db: DbSession):
    _check_instructor(db, data.instructor_id)
    course = Course(**data.model_dump())
    db.add(course)
    try:
        db.flush()
    except IntegrityError:
        raise HTTPException(409, "A course with this code already exists.") from None
    log_activity(db, admin, f"Created course {course.title}", course.id)
    db.commit()
    return course_service.list_courses(db, Course.id == course.id)[0]


@router.patch("/courses/{course_id}", response_model=CourseOut)
def update_course(course_id: int, data: CourseUpdateIn, admin: AdminUser, db: DbSession):
    course = _course(db, course_id)
    changes = data.model_dump(exclude_unset=True)
    if "instructor_id" in changes and changes["instructor_id"] != course.instructor_id:
        _check_instructor(db, changes["instructor_id"])
    for field, value in changes.items():
        if value is not None or field == "instructor_id":
            setattr(course, field, value)
    log_activity(db, admin, f"Updated course {course.title}", course.id)
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "A course with this code already exists.") from None
    return course_service.list_courses(db, Course.id == course_id)[0]


# ---------- Enrollments ----------

@router.get("/courses/{course_id}/enrollments", response_model=list[EnrollmentOut])
def list_enrollments(course_id: int, db: DbSession):
    _course(db, course_id)
    rows = db.execute(
        select(Enrollment, User).join(Enrollment.student).where(Enrollment.course_id == course_id)
        .order_by(User.full_name)
    )
    return [
        {
            "id": enrollment.id,
            "student_id": student.id,
            "student_name": student.full_name,
            "student_email": student.email,
            "enrolled_at": enrollment.enrolled_at,
        }
        for enrollment, student in rows
    ]


@router.post("/courses/{course_id}/enrollments", response_model=Message, status_code=201)
def enroll_students(course_id: int, data: EnrollIn, admin: AdminUser, db: DbSession):
    course = _course(db, course_id)
    wanted = set(data.student_ids)
    valid = set(
        db.scalars(select(User.id).where(User.id.in_(wanted), User.role == STUDENT, User.is_active))
    )
    if valid != wanted:
        raise HTTPException(400, "Only active students can be enrolled.")
    already = set(db.scalars(select(Enrollment.student_id).where(Enrollment.course_id == course_id)))
    new_ids = wanted - already
    db.add_all(Enrollment(student_id=student_id, course_id=course_id) for student_id in new_ids)
    if new_ids:
        log_activity(db, admin, f"Enrolled {len(new_ids)} student(s) in {course.title}", course_id)
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "A student was just enrolled by someone else. Please try again.") from None
    return {"message": f"{len(new_ids)} student(s) enrolled."}


@router.delete("/enrollments/{enrollment_id}", response_model=Message)
def remove_enrollment(enrollment_id: int, admin: AdminUser, db: DbSession):
    enrollment = db.get(Enrollment, enrollment_id)
    if enrollment is None:
        raise HTTPException(404, "Enrollment not found.")
    name, course = enrollment.student.full_name, enrollment.course
    db.delete(enrollment)
    log_activity(db, admin, f"Removed {name} from {course.title}", course.id)
    db.commit()
    return {"message": f"{name} was removed from {course.title}."}
