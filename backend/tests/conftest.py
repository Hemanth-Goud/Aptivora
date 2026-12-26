"""Test setup. Tests use their own PostgreSQL database, never your real one."""

import os

os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql://aptivora:aptivora@localhost:5432/aptivora_test"
)
os.environ["PGTZ"] = "Asia/Kolkata"  # the database may run in any time zone
os.environ["JWT_SECRET"] = "test-secret-that-is-only-used-by-the-tests-123456"
os.environ["GEMINI_API_KEY"] = ""  # tests never call the real AI
os.environ["GEMINI_MODEL"] = "gemini-3.5-flash-lite"  # do not depend on the .env of this computer

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

import app.models  # noqa: F401
from app.core.rate_limit import ai_requests, chat_messages, failed_logins
from app.core.security import create_access_token, hash_password
from app.database.session import Base, SessionLocal, engine
from app.main import app as fastapi_app
from app.models import User

PASSWORD = "Password@123"
PASSWORD_HASH = hash_password(PASSWORD)

if not engine.url.database.endswith("_test"):
    raise SystemExit("Refusing to run: the test database name must end with _test")


@pytest.fixture(scope="session", autouse=True)
def tables():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)


@pytest.fixture(autouse=True)
def clean_database(tables):
    """Start every test with empty tables."""
    names = ", ".join(table.name for table in Base.metadata.sorted_tables)
    with engine.begin() as connection:
        connection.execute(text(f"TRUNCATE {names} RESTART IDENTITY CASCADE"))
    failed_logins.reset()
    ai_requests.reset()
    chat_messages.reset()


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


@pytest.fixture
def client():
    return TestClient(fastapi_app)


class Person:
    """A logged-in user who can call the API: person.get('/student/dashboard')."""

    def __init__(self, user: User):
        self.id = user.id
        self.email = user.email
        self.http = TestClient(fastapi_app, headers={"Authorization": f"Bearer {create_access_token(user)}"})

    def __getattr__(self, method):
        return lambda path, **kwargs: getattr(self.http, method)(f"/api{path}", **kwargs)


@pytest.fixture
def make_user(db):
    def make(role: str, name: str = "Test User", **extra) -> Person:
        count = db.query(User).count() + 1
        user = User(
            full_name=name, email=f"user{count}@test.com", password_hash=PASSWORD_HASH, role=role, **extra
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return Person(user)

    return make


@pytest.fixture
def admin(make_user):
    return make_user("admin", "Asha Admin")


@pytest.fixture
def instructor(make_user):
    return make_user("instructor", "Ishan Instructor")


@pytest.fixture
def student(make_user):
    return make_user("student", "Sara Student")
