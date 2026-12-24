"""The AI assistant: any logged-in person can type a question and get a live answer."""

from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.core.rate_limit import chat_messages
from app.database.session import utc_now
from app.models import INSTRUCTOR, STUDENT, AssessmentAttempt, Course
from app.schemas.chat import ChatIn, ChatOut
from app.services import ai_service
from app.services.access_service import enrolled_course_ids

router = APIRouter(prefix="/chat", tags=["AI assistant"])


@router.post("", response_model=ChatOut)
def ask(data: ChatIn, user: CurrentUser, db: DbSession):
    if data.messages[-1].sender != "user":
        raise HTTPException(422, "The last message must be your question.")
    if len(data.messages[-1].text) > 4000:
        raise HTTPException(422, "Your message is too long. The limit is 4,000 characters.")

    courses: list[str] = []
    if user.role == STUDENT:
        # The assistant must not become a way to get answers during an exam.
        in_exam = db.scalar(
            select(AssessmentAttempt.id).where(
                AssessmentAttempt.student_id == user.id,
                AssessmentAttempt.status == "in_progress",
                AssessmentAttempt.expires_at > utc_now(),
            )
        )
        if in_exam:
            raise HTTPException(409, "The AI assistant is closed while you are taking an assessment.")
        courses = list(db.scalars(select(Course.title).where(Course.id.in_(enrolled_course_ids(user)))))
    elif user.role == INSTRUCTOR:
        courses = list(db.scalars(select(Course.title).where(Course.instructor_id == user.id)))

    key = str(user.id)
    chat_messages.check(key, "You have reached the limit of 60 messages in one hour. Please try again later.")
    chat_messages.add(key)
    role = user.role
    db.commit()  # give the database connection back while we wait for the AI

    try:
        reply, model = ai_service.chat(role, courses, [(item.sender, item.text) for item in data.messages])
    except ai_service.AIUnavailable as error:
        raise HTTPException(503, f"The AI could not answer because {error}. Please try again.") from error
    return {"reply": reply, "model": model}
