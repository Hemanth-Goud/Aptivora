import io

import pytest
from docx import Document


@pytest.fixture
def course(admin, instructor):
    body = {"code": "py101", "title": "Python Basics", "instructor_id": instructor.id}
    return admin.post("/admin/courses", json=body).json()


@pytest.fixture
def topic(course, instructor):
    return instructor.post(f"/instructor/courses/{course['id']}/topics", json={"name": "Loops"}).json()


def add_note(instructor, topic, title="Loop notes"):
    data = {"topic_id": topic["id"], "title": title, "kind": "note", "text_content": "for and while"}
    return instructor.post("/instructor/materials", data=data)


def upload(instructor, topic, name, content):
    data = {"topic_id": topic["id"], "title": "My file", "kind": "file"}
    return instructor.post("/instructor/materials", data=data, files={"file": (name, content)})


def test_admin_creates_updates_and_assigns(admin, course, make_user):
    assert course["code"] == "PY101"
    other = make_user("instructor", "Second Teacher")
    path = f"/admin/courses/{course['id']}"
    updated = admin.patch(path, json={"title": "Python 1", "instructor_id": other.id}).json()
    assert (updated["title"], updated["instructor_name"]) == ("Python 1", "Second Teacher")
    assert admin.patch(path, json={"instructor_id": None}).json()["instructor_id"] is None
    assert admin.post("/admin/courses", json={"code": "PY101", "title": "Copy"}).status_code == 409


def test_a_student_cannot_be_assigned_as_instructor(admin, course, student):
    response = admin.patch(f"/admin/courses/{course['id']}", json={"instructor_id": student.id})
    assert response.status_code == 400


def test_enrollment_controls_course_access(admin, course, student, instructor, topic):
    material = add_note(instructor, topic).json()
    for path in (f"/student/courses/{course['id']}", f"/materials/{material['id']}"):
        assert student.get(path).status_code == 403
    assert student.get("/student/materials").json() == []

    enroll = f"/admin/courses/{course['id']}/enrollments"
    assert admin.post(enroll, json={"student_ids": [student.id]}).status_code == 201
    admin.post(enroll, json={"student_ids": [student.id]})  # repeating is harmless
    enrollments = admin.get(enroll).json()
    assert len(enrollments) == 1
    assert student.get(f"/student/courses/{course['id']}").status_code == 200
    assert student.get(f"/materials/{material['id']}").json()["text_content"] == "for and while"

    admin.delete(f"/admin/enrollments/{enrollments[0]['id']}")
    assert student.get(f"/student/courses/{course['id']}").status_code == 403


def test_instructor_cannot_touch_another_instructors_course(course, topic, make_user):
    outsider = make_user("instructor")
    assert outsider.get(f"/instructor/courses/{course['id']}").status_code == 404
    assert add_note(outsider, topic).status_code == 404


def test_file_upload_and_download(instructor, topic):
    document = Document()
    document.add_paragraph("A loop repeats work.")
    buffer = io.BytesIO()
    document.save(buffer)
    response = upload(instructor, topic, "notes.docx", buffer.getvalue())
    assert response.status_code == 201
    download = instructor.get(f"/materials/{response.json()['id']}/download")
    assert download.content == buffer.getvalue()
    assert download.headers["content-disposition"].startswith("attachment")


@pytest.mark.parametrize(
    "name, content, status",
    [
        ("virus.exe", b"MZ", 415),
        ("fake.pdf", b"not really a pdf", 415),
        ("fake.docx", b"PK broken", 415),
        ("empty.txt", b"", 400),
        ("huge.txt", b"a" * (5 * 1024 * 1024 + 1), 413),
    ],
)
def test_bad_uploads_are_rejected(instructor, topic, name, content, status):
    assert upload(instructor, topic, name, content).status_code == status


def test_links_must_be_web_addresses(instructor, topic):
    data = {"topic_id": topic["id"], "title": "Bad link", "kind": "link", "url": "javascript:alert(1)"}
    assert instructor.post("/instructor/materials", data=data).status_code == 422


def test_search_and_filters(admin, instructor, topic, make_user):
    add_note(instructor, topic, "Loop notes")
    add_note(instructor, topic, "Extra reading")
    assert len(instructor.get("/instructor/materials", params={"q": "extra"}).json()) == 1
    assert instructor.get("/instructor/materials", params={"q": "%"}).json() == []

    make_user("student", "Meera Nair")
    make_user("student", "Arjun Rao", is_active=False)
    search = {"role": "student", "q": "meera"}
    assert [u["full_name"] for u in admin.get("/admin/users", params=search).json()] == ["Meera Nair"]
    inactive = {"role": "student", "is_active": False}
    assert [u["full_name"] for u in admin.get("/admin/users", params=inactive).json()] == ["Arjun Rao"]


def test_people_with_records_cannot_be_deleted(admin, course, instructor, make_user):
    assert admin.delete(f"/admin/users/{instructor.id}").status_code == 409
    assert admin.delete(f"/admin/users/{make_user('student').id}").status_code == 200
    assert admin.delete(f"/admin/users/{admin.id}").status_code == 404
