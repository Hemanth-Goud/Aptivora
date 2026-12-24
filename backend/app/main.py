"""The starting point of the backend. Run with: uvicorn app.main:app --reload"""

import logging

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api import (
    admin,
    auth,
    chat,
    instructor_assessments,
    instructor_courses,
    instructor_questions,
    materials,
    reports,
    student,
    student_courses,
)
from app.api.deps import DbSession
from app.core.config import get_settings

logger = logging.getLogger("aptivora")

app = FastAPI(
    title="Aptivora API",
    description="AI-powered learning and performance platform. Log in, then paste your token under Authorize.",
    version="1.0.0",
)


@app.exception_handler(RequestValidationError)
def show_validation_errors(request: Request, error: RequestValidationError):
    """Turn Pydantic's detailed report into one readable sentence per field."""
    messages = []
    for item in error.errors():
        field = str(item["loc"][-1]).replace("_", " ").capitalize()
        if item["loc"][-1] == "email" and item["type"] == "value_error":
            messages.append("Please enter a valid email address")
            continue
        messages.append(f"{field}: {item['msg'].removeprefix('Value error, ')}")
    return JSONResponse(status_code=422, content={"detail": ". ".join(messages)})


@app.middleware("http")
async def protect_responses(request: Request, call_next):
    """Hide internal errors from users and add basic security headers."""
    try:
        response = await call_next(request)
    except Exception:
        logger.exception("Unexpected error on %s %s", request.method, request.url.path)
        response = JSONResponse(status_code=500, content={"detail": "Something went wrong on our side."})
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


# Added last so it wraps everything: even error replies carry the CORS headers.
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origin_list,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["Content-Disposition"],
)

for module in (
    auth, admin, reports, instructor_courses, instructor_questions, instructor_assessments,
    student_courses, student, materials, chat,
):
    app.include_router(module.router, prefix="/api")


@app.get("/api/health", tags=["Health"])
def health(db: DbSession):
    """Used by the hosting platform to check that the API and database are alive."""
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        raise HTTPException(503, "Database is not reachable.") from None
    return {
        "status": "ok",
        "database": "ok",
        "ai_mode": "gemini" if get_settings().gemini_api_key else "demo_bank",
    }
