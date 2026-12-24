from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, EmailStr

from app.schemas.common import ApiModel, LowerCase, Name, Password

Email = Annotated[EmailStr, LowerCase]


class RegisterIn(BaseModel):
    full_name: Name
    email: Email
    password: Password


class LoginIn(BaseModel):
    email: Email
    password: str


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: Password


class UserOut(ApiModel):
    id: int
    full_name: str
    email: str
    role: str
    is_active: bool
    is_demo: bool
    created_at: datetime


class UserListItem(UserOut):
    course_count: int  # enrolled courses for students, assigned courses for instructors


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UserCreateIn(BaseModel):
    full_name: Name
    email: Email
    password: Password
    role: Literal["student", "instructor"]


class UserUpdateIn(BaseModel):
    full_name: Name | None = None
    email: Email | None = None
    password: Password | None = None
    is_active: bool | None = None
