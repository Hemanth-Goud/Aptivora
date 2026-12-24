"""Reusable field types. Pydantic checks these before our code ever runs."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, AwareDatetime, BaseModel, ConfigDict, StringConstraints


def _password_fits_bcrypt(value: str) -> str:
    if len(value.encode()) > 72:
        raise ValueError("Password is too long (72 bytes maximum)")
    if value.isalpha() or value.isdigit():
        raise ValueError("Use a mix of letters and numbers or symbols")
    return value


def _lower(value: str) -> str:
    return value.lower()


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=150)]
LongText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=5000)]
Password = Annotated[str, StringConstraints(min_length=8), AfterValidator(_password_fits_bcrypt)]
LowerCase = AfterValidator(_lower)
Difficulty = Literal["easy", "medium", "hard"]
AwareTime = AwareDatetime  # a date and time that includes its time zone


class ApiModel(BaseModel):
    """Lets Pydantic read values straight from database objects."""

    model_config = ConfigDict(from_attributes=True)


class Message(BaseModel):
    message: str


class ActivityOut(BaseModel):
    message: str
    user_name: str | None
    created_at: datetime
