"""Registration, login, logout and password change."""

from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from app.api.deps import CurrentUser, DbSession, TokenClaims
from app.core.config import get_settings
from app.core.rate_limit import failed_logins
from app.core.security import DUMMY_HASH, create_access_token, hash_password, verify_password
from app.database.session import utc_now
from app.models import STUDENT, RevokedToken, User
from app.schemas.common import Message
from app.schemas.user import ChangePasswordIn, LoginIn, RegisterIn, TokenOut, UserOut
from app.services.activity_service import log_activity

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenOut, status_code=201)
def register(data: RegisterIn, db: DbSession):
    """Public sign-up always creates a Student. Only an admin can create instructors."""
    user = User(
        full_name=data.full_name,
        email=data.email,
        password_hash=hash_password(data.password),
        role=STUDENT,
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        raise HTTPException(409, "An account with this email already exists.") from None
    log_activity(db, user, "Registered as a new student")
    db.commit()
    db.refresh(user)
    return {"access_token": create_access_token(user), "user": user}


@router.post("/login", response_model=TokenOut)
def login(data: LoginIn, request: Request, db: DbSession):
    client = request.client.host if request.client else "unknown"
    key = f"{client}:{data.email}"
    failed_logins.check(key, "Too many failed attempts. Please wait five minutes and try again.")

    user = db.scalar(select(User).where(User.email == data.email))
    password_ok = verify_password(data.password, user.password_hash if user else DUMMY_HASH)
    if user is None or not password_ok:
        failed_logins.add(key)
        raise HTTPException(401, "Incorrect email or password.")
    if not user.is_active:
        raise HTTPException(403, "This account is deactivated. Please contact the administrator.")
    return {"access_token": create_access_token(user), "user": user}


@router.post("/logout", response_model=Message)
def logout(claims: TokenClaims, user: CurrentUser, db: DbSession):
    """Block this token so it cannot be used again, even if someone copied it."""
    db.execute(delete(RevokedToken).where(RevokedToken.expires_at < utc_now()))  # tidy old rows
    db.merge(
        RevokedToken(jti=claims["jti"], expires_at=datetime.fromtimestamp(claims["exp"], UTC))
    )
    db.commit()
    return {"message": "You have been logged out."}


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user


@router.post("/change-password", response_model=TokenOut)
def change_password(data: ChangePasswordIn, user: CurrentUser, db: DbSession):
    if user.is_demo and get_settings().protect_demo_accounts:
        raise HTTPException(403, "Demo account passwords are locked so that everyone can keep using them.")
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(400, "Your current password is incorrect.")
    user.password_hash = hash_password(data.new_password)
    user.token_version += 1  # logs out every other device
    db.commit()
    db.refresh(user)
    return {"access_token": create_access_token(user), "user": user}
