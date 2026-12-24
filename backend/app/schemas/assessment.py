from datetime import datetime
from typing import Literal, Self

from pydantic import BaseModel, Field, model_validator

from app.schemas.common import ActivityOut, AwareTime, LongText, Title

# ---------- What an instructor sends ----------


class AssessmentIn(BaseModel):
    course_id: int
    title: Title
    description: LongText = ""
    difficulty: Literal["easy", "medium", "hard", "mixed"] = "mixed"
    question_count: int = Field(ge=1, le=100)
    marks_per_question: int = Field(default=1, ge=1, le=20)
    passing_marks: int = Field(ge=1)
    duration_minutes: int = Field(ge=1, le=300)
    available_from: AwareTime | None = None
    available_until: AwareTime | None = None
    instant_results: bool = False
    question_ids: list[int] = Field(default=[], max_length=100)

    @model_validator(mode="after")
    def check_numbers_and_dates(self) -> Self:
        total = self.question_count * self.marks_per_question
        if self.passing_marks > total:
            raise ValueError(f"Passing marks cannot be more than the total of {total}")
        if self.available_from and self.available_until and self.available_until <= self.available_from:
            raise ValueError("The closing time must be after the opening time")
        if len(set(self.question_ids)) != len(self.question_ids):
            raise ValueError("The same question was selected twice")
        return self


# ---------- What a student sends ----------


class AnswerIn(BaseModel):
    question_id: int
    option_id: int | None  # null clears the answer


class SubmitIn(BaseModel):
    answers: list[AnswerIn] = Field(default=[], max_length=100)


# ---------- What the API returns ----------


class AssessmentOut(BaseModel):
    id: int
    title: str
    description: str
    course_id: int
    course_code: str
    course_title: str
    difficulty: str
    question_count: int
    selected_count: int
    marks_per_question: int
    total_marks: int
    passing_marks: int
    duration_minutes: int
    available_from: datetime | None
    available_until: datetime | None
    status: str
    instant_results: bool
    results_released_at: datetime | None
    attempt_count: int
    average: float | None


class AssessmentDetailOut(AssessmentOut):
    question_ids: list[int]


class StudentAssessmentOut(BaseModel):
    """Notice what is missing: no questions and no answers."""

    id: int
    title: str
    description: str
    course_id: int
    course_title: str
    difficulty: str
    question_count: int
    total_marks: int
    passing_marks: int
    duration_minutes: int
    available_from: datetime | None
    available_until: datetime | None
    state: Literal["upcoming", "available", "in_progress", "awaiting_results", "completed", "missed"]
    attempt_id: int | None
    percentage: float | None


class ExamOption(BaseModel):
    id: int
    text: str


class ExamQuestion(BaseModel):
    """Has no is_correct and no explanation, so answers cannot leak to the browser."""

    id: int
    text: str
    options: list[ExamOption]
    selected_option_id: int | None


class ExamOut(BaseModel):
    attempt_id: int
    title: str
    course_title: str
    total_marks: int
    passing_marks: int
    marks_per_question: int
    expires_at: datetime
    seconds_remaining: float
    questions: list[ExamQuestion]


class SubmitOut(BaseModel):
    attempt_id: int
    status: str
    results_visible: bool
    message: str


class ResultRow(BaseModel):
    attempt_id: int
    student_id: int
    student_name: str
    student_email: str
    assessment_id: int
    assessment_title: str
    course_id: int
    course_title: str
    score: int
    total_marks: int
    percentage: float
    passed: bool
    status: str
    submitted_at: datetime
    results_visible: bool


class TopicScore(BaseModel):
    topic_id: int
    topic_name: str
    course_title: str
    correct: int
    total: int
    percentage: float


class ReviewOption(BaseModel):
    id: int
    text: str
    is_correct: bool


class ReviewQuestion(BaseModel):
    id: int
    text: str
    topic_name: str
    explanation: str
    selected_option_id: int | None
    is_correct: bool
    options: list[ReviewOption]


class MaterialLink(BaseModel):
    id: int
    title: str
    kind: str


class RecommendationOut(BaseModel):
    id: int
    topic_id: int
    topic_name: str
    course_id: int
    course_title: str
    assessment_title: str
    attempt_id: int
    topic_percentage: float
    message: str
    is_completed: bool
    study_plan: list[str]
    study_plan_source: str | None
    materials: list[MaterialLink]
    created_at: datetime


class ReviewOut(BaseModel):
    result: ResultRow
    topics: list[TopicScore]
    questions: list[ReviewQuestion]
    recommendations: list[RecommendationOut]


class CourseScore(BaseModel):
    course_id: int
    course_title: str
    average: float
    result_count: int


class TrendPoint(BaseModel):
    label: str
    average: float
    result_count: int


class Summary(BaseModel):
    average: float | None
    pass_rate: float | None
    result_count: int


class Analytics(BaseModel):
    summary: Summary
    courses: list[CourseScore]
    topics: list[TopicScore]
    trend: list[TrendPoint]


class AdminDashboard(BaseModel):
    student_count: int
    instructor_count: int
    course_count: int
    assessment_count: int
    analytics: Analytics
    activity: list[ActivityOut]


class InstructorDashboard(BaseModel):
    course_count: int
    student_count: int
    assessment_count: int
    draft_question_count: int
    analytics: Analytics
    recent_results: list[ResultRow]
    activity: list[ActivityOut]


class StudentDashboard(BaseModel):
    course_count: int
    available_count: int
    completed_count: int
    analytics: Analytics
    history: list[ResultRow]
    assessments: list[StudentAssessmentOut]
    recommendations: list[RecommendationOut]


class StudentProgress(BaseModel):
    analytics: Analytics
    history: list[ResultRow]


class StudentRow(BaseModel):
    id: int
    full_name: str
    email: str
    courses: list[str]
    result_count: int
    average: float | None


class StudentProfile(BaseModel):
    student: StudentRow
    analytics: Analytics
    history: list[ResultRow]
    recommendations: list[RecommendationOut]
