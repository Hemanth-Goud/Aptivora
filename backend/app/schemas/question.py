from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, model_validator

from app.schemas.common import Difficulty

QuestionText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=1000)]
OptionText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]
Explanation = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=2000)]


class QuestionContent(BaseModel):
    """The rules every MCQ must follow, whether typed by a person or written by AI."""

    text: QuestionText
    options: list[OptionText] = Field(min_length=4, max_length=4)
    correct_index: int = Field(ge=0, le=3)
    explanation: Explanation

    @model_validator(mode="after")
    def options_must_differ(self):
        if len({option.casefold() for option in self.options}) != 4:
            raise ValueError("The four options must all be different")
        return self


class QuestionCreateIn(QuestionContent):
    topic_id: int
    difficulty: Difficulty


class QuestionStatusIn(BaseModel):
    question_ids: list[int] = Field(min_length=1, max_length=100)
    status: Literal["approved", "rejected", "draft"]


class GenerateIn(BaseModel):
    topic_id: int
    difficulty: Difficulty
    count: int = Field(ge=1, le=20)
    question_type: Literal["mcq"] = "mcq"
    material_id: int | None = None  # optional: base the questions on this material
    instructions: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ""
    allow_demo: bool = False  # True = the instructor agreed to stored demo questions if the AI fails


class OptionOut(BaseModel):
    id: int
    text: str
    is_correct: bool


class QuestionOut(BaseModel):
    id: int
    text: str
    explanation: str
    difficulty: str
    status: str
    source: str
    ai_model: str | None
    topic_id: int
    topic_name: str
    course_id: int
    course_title: str
    is_locked: bool
    options: list[OptionOut]
    created_at: datetime


class GenerateOut(BaseModel):
    source: Literal["gemini", "demo_bank"]
    notice: str
    questions: list[QuestionOut]
