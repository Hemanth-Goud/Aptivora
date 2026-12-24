"""Password hashing and JWT login tokens."""

import uuid
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.core.config import get_settings

ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    """Turn a password into a one-way hash. The real password is never stored."""
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), password_hash.encode())
    except ValueError:  # bcrypt rejects passwords longer than 72 bytes
        return False


# Checked when an email is unknown, so both failures take the same time.
# Otherwise a fast reply would reveal which emails have accounts.
DUMMY_HASH = hash_password("not-a-real-password")


def create_access_token(user) -> str:
    now = datetime.now(UTC)
    claims = {
        "sub": str(user.id),
        "ver": user.token_version,  # changes when the password changes
        "jti": uuid.uuid4().hex,  # unique token id, used by logout
        "iat": now,
        "exp": now + timedelta(minutes=get_settings().access_token_minutes),
    }
    return jwt.encode(claims, get_settings().jwt_secret, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    """Return the token's claims. Raises jwt.PyJWTError if it is fake or expired."""
    return jwt.decode(
        token,
        get_settings().jwt_secret,
        algorithms=[ALGORITHM],
        options={"require": ["sub", "ver", "jti", "exp"]},
    )
