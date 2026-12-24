"""Shared checks that run before an endpoint: who is calling, and what may they do?"""

from typing import Annotated

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database.session import get_db
from app.models import ADMIN, INSTRUCTOR, STUDENT, RevokedToken, User

DbSession = Annotated[Session, Depends(get_db)]
bearer = HTTPBearer(auto_error=False)
Credentials = Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]


def get_token_claims(credentials: Credentials) -> dict:
    if credentials is None:
        raise HTTPException(401, "Please log in to continue.")
    try:
        return decode_access_token(credentials.credentials)
    except jwt.PyJWTError:
        raise HTTPException(401, "Your session has expired. Please log in again.") from None


TokenClaims = Annotated[dict, Depends(get_token_claims)]


def get_current_user(claims: TokenClaims, db: DbSession) -> User:
    """Load the user behind the token. The role always comes from the database."""
    user = db.get(User, int(claims["sub"]))
    logged_out = db.get(RevokedToken, claims["jti"]) is not None
    if user is None or not user.is_active or logged_out or user.token_version != claims["ver"]:
        raise HTTPException(401, "Your session has ended. Please log in again.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_role(role: str):
    """Build a check that lets only one role through."""

    def check(user: CurrentUser) -> User:
        if user.role != role:
            raise HTTPException(403, "You do not have permission to do this.")
        return user

    return check


AdminUser = Annotated[User, Depends(require_role(ADMIN))]
InstructorUser = Annotated[User, Depends(require_role(INSTRUCTOR))]
StudentUser = Annotated[User, Depends(require_role(STUDENT))]
