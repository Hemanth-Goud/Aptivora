"""Clicks through the whole app in a real browser, using all three roles.

Start the backend and frontend first, with demo data loaded. Then:
    pip install playwright && playwright install chromium
    python e2e/full_workflow.py

It creates its own course, instructor questions and student, so demo data stays usable.
"""

import os
import re
import sys
import tempfile
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

SITE = os.environ.get("SITE_URL", "http://localhost:5173")
STAMP = str(int(time.time()))[-6:]
COURSE = f"Test Course {STAMP}"
STUDENT = f"student{STAMP}@test.com"
SHORT = f"One minute quiz {STAMP}"
EXAM = f"Loops exam {STAMP}"


def step(text):
    print(f"  ok  {text}", flush=True)


def login(browser, email, password):
    page = browser.new_context(viewport={"width": 1366, "height": 900}, accept_downloads=True).new_page()
    page.goto(f"{SITE}/login")
    page.get_by_label("Email").fill(email)
    page.get_by_label("Password").fill(password)
    page.get_by_role("button", name="Log in").click()
    page.wait_for_url(re.compile(r"/(admin|instructor|student)$"))
    return page


def dialog(page):
    return page.locator("dialog[open]").last


def create_assessment(page, title, minutes, practice):
    page.goto(f"{SITE}/instructor/assessments/new")
    page.get_by_label("Course").select_option(label=COURSE)
    page.get_by_label("Title").fill(title)
    page.get_by_label("Number of questions").fill("3")
    page.get_by_label("Passing marks").fill("2")
    page.get_by_label("Duration (minutes)").fill(str(minutes))
    if practice:
        page.get_by_label("Practice quiz").check()
    page.get_by_role("button", name="Pick for me").click()
    expect(page.get_by_text("Questions (3 of 3)")).to_be_visible()
    page.get_by_role("button", name="Save and publish").click()
    dialog(page).get_by_role("button", name="Publish").click()
    expect(page.get_by_text("Assessment published.")).to_be_visible()


def start(page, title):
    page.goto(f"{SITE}/student/assessments")
    card = page.locator("article").filter(has_text=title)
    card.get_by_role("button", name="Start assessment").click()
    dialog(page).get_by_role("button", name="Start now").click()
    page.wait_for_url("**/exam/*")
    expect(page.get_by_role("timer")).to_be_visible()


def seconds_left(page):
    minutes, seconds = page.get_by_role("timer").inner_text().strip().split(":")
    return int(minutes) * 60 + int(seconds)


def run(browser):
    # Registration
    student = browser.new_context(viewport={"width": 1366, "height": 900}).new_page()
    student.goto(f"{SITE}/register")
    student.get_by_label("Full name").fill("Test Learner")
    student.get_by_label("Email").fill(STUDENT)
    student.get_by_label("Password", exact=True).fill("Learner@1")
    student.get_by_label("Confirm password").fill("Learner@1")
    student.get_by_role("button", name="Create account").click()
    expect(student.get_by_text("You are not enrolled in a course yet")).to_be_visible()
    step("a new student can register")

    student.goto(f"{SITE}/admin/students")
    student.wait_for_url("**/student")
    step("a student who types an admin address is sent back")

    # Admin: course, instructor, enrollment
    admin = login(browser, "admin@aptivora.demo", "Admin@123")
    admin.goto(f"{SITE}/admin/courses")
    admin.get_by_role("button", name="Create course").click()
    form = dialog(admin)
    form.get_by_label("Course code").fill(f"T{STAMP}")
    form.get_by_label("Title").fill(COURSE)
    form.get_by_label("Instructor").select_option(label="Neha Sharma")
    form.get_by_role("button", name="Save").click()
    expect(admin.get_by_text(f"{COURSE} was saved.")).to_be_visible()
    admin.get_by_role("button", name=f"Manage students in {COURSE}").click()
    dialog(admin).get_by_placeholder("Search students").fill(STUDENT)
    dialog(admin).get_by_label("Test Learner").check()
    dialog(admin).get_by_role("button", name="Enroll 1 selected").click()
    expect(dialog(admin).get_by_text("Enrolled (1)")).to_be_visible()
    step("the admin creates a course, assigns an instructor and enrolls the student")

    # Instructor: topic, file upload
    teacher = login(browser, "neha@aptivora.demo", "Teach@123")
    teacher.goto(f"{SITE}/instructor/courses")
    teacher.get_by_text(COURSE).click()
    teacher.get_by_role("button", name="Add topic").first.click()
    dialog(teacher).get_by_label("Topic name").fill("Python Loops")
    dialog(teacher).get_by_label("Revision advice").fill("Practise ten small loops.")
    dialog(teacher).get_by_role("button", name="Save").click()
    expect(teacher.get_by_role("heading", name="Python Loops")).to_be_visible()
    notes = Path(tempfile.mkdtemp()) / "loops.txt"
    notes.write_text("A for-loop repeats work for each item.")
    teacher.get_by_role("button", name="Add material", exact=True).click()
    form = dialog(teacher)
    form.get_by_label("Type").select_option("file")
    form.get_by_label("Title").fill("Loop handout")
    form.get_by_label("File").set_input_files(notes)
    form.get_by_role("button", name="Save").click()
    expect(teacher.get_by_text("Loop handout", exact=True)).to_be_visible()
    step("the instructor adds a topic and uploads a file")

    # Instructor: generate, edit, approve
    teacher.goto(f"{SITE}/instructor/generate")
    teacher.get_by_label("Course").select_option(label=COURSE)
    teacher.get_by_label("Topic").select_option(label="Python Loops")
    teacher.get_by_label("Questions").fill("3")
    teacher.get_by_role("button", name="Generate questions").click()
    expect(teacher.locator("article")).to_have_count(3, timeout=100_000)
    expect(teacher.locator("article").get_by_text("Draft", exact=True)).to_have_count(3)
    print("      notice shown:", teacher.get_by_role("status").first.inner_text())
    teacher.locator("article").first.get_by_role("button", name="Edit").click()
    dialog(teacher).get_by_label("Explanation").fill("Edited by the instructor.")
    dialog(teacher).get_by_role("button", name="Save as draft").click()
    expect(teacher.get_by_text("Edited by the instructor.")).to_be_visible()
    teacher.get_by_label("Select all").check()
    teacher.get_by_role("button", name="Approve", exact=True).first.click()
    expect(teacher.locator("article").get_by_text("Approved", exact=True)).to_have_count(3)
    step("questions are generated as drafts, edited, then approved")

    create_assessment(teacher, EXAM, 10, practice=False)
    create_assessment(teacher, SHORT, 1, practice=True)
    step("the instructor publishes two assessments")

    # Student: exam with refresh
    start(student, EXAM)
    before = seconds_left(student)
    student.locator("label").filter(has=student.locator("input[type=radio]")).first.click()
    expect(student.get_by_role("button", name="Question 1, answered")).to_be_visible()
    student.wait_for_timeout(3000)
    student.reload()
    expect(student.get_by_role("button", name="Question 1, answered")).to_be_visible()
    after = seconds_left(student)
    assert before - 15 < after <= before - 3, f"timer went from {before} to {after}"
    step(f"after a refresh the timer continues ({before}s, then {after}s) and the answer is kept")
    student.get_by_role("button", name="Submit assessment").click()
    expect(dialog(student).get_by_text("You have 2 unanswered questions.")).to_be_visible()
    dialog(student).get_by_role("button", name="Submit").click()
    student.wait_for_url("**/student/assessments")
    card = student.locator("article").filter(has_text=EXAM)
    expect(card.get_by_text("Waiting for results")).to_be_visible()
    step("the score stays hidden until the instructor releases it")

    # Student: start a one-minute quiz and leave it alone while the instructor works
    start(student, SHORT)

    # Release
    teacher.goto(f"{SITE}/instructor/assessments")
    teacher.get_by_role("row").filter(has_text=EXAM).get_by_role("button", name="Release results").click()
    dialog(teacher).get_by_role("button", name="Release results").click()
    expect(teacher.get_by_text("Results released to students.")).to_be_visible()
    print("      waiting for the one-minute timer to reach zero")
    student.wait_for_url("**/student/results/*", timeout=80_000)
    expect(student.get_by_text("Submitted automatically when time ran out")).to_be_visible()
    expect(student.get_by_text("Practise ten small loops.")).to_be_visible()
    step("an unfinished quiz submits itself, and a weak topic gets a recommendation")

    student.goto(f"{SITE}/student/results")
    expect(student.get_by_role("table").get_by_text(EXAM)).to_be_visible()
    student.goto(f"{SITE}/student/recommendations")
    student.get_by_role("button", name="Make a study plan").first.click()
    expect(student.get_by_text("Study plan", exact=True)).to_be_visible(timeout=100_000)
    step("released results and a study plan appear for the student")

    # Reports and downloads
    teacher.goto(f"{SITE}/instructor/reports")
    teacher.get_by_placeholder("Search by student or assessment").fill(STUDENT)
    expect(teacher.locator("table:not(.sr-only) tbody tr")).to_have_count(2)
    with teacher.expect_download() as download:
        teacher.get_by_role("button", name="Export CSV").click()
    assert "Test Learner" in Path(download.value.path()).read_text(encoding="utf-8-sig")
    step("reports can be searched and exported")

    # Logout
    student.get_by_role("button", name="Log out").click()
    student.wait_for_url("**/login")
    student.goto(f"{SITE}/student")
    student.wait_for_url("**/login")
    step("after logging out, the dashboard is closed")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("CHROME_PATH"))
        expect.set_options(timeout=15_000)
        run(browser)
        browser.close()
    print("Every step passed.")
    sys.exit()
