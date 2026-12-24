# Study guide

Read one module at a time. For each one, open the files, find the functions named here, and explain them aloud in your own words. Then do the small exercise. Making a change yourself is the best preparation for the interview.

## The big picture: what happens when you click

Example: a student opens "My courses".

1. `pages/student/Courses.jsx` calls `useApi('/student/courses')`.
2. `services/api.js` adds the login token and sends the request.
3. FastAPI finds the matching function, `my_courses()` in `api/student_courses.py`.
4. `require_role` in `api/deps.py` reads the token, loads the user and checks the role.
5. `course_service.list_courses()` runs a SQL query limited to enrolled courses.
6. Pydantic shapes the reply, and React draws the cards.

Every feature follows this path. If you can explain it, you can explain the whole app.

**Start everything:** `uvicorn app.main:app --reload` in `backend`, `npm run dev` in `frontend`. Try the API at http://localhost:8000/docs.

---

## Module 1: Login and roles

**What it does.** People prove who they are, then see only their own area.

**Files.** `core/security.py`, `api/auth.py`, `api/deps.py`, `context/AuthContext.jsx`. **Tables.** `users`, `revoked_tokens`.

**Endpoints.** `POST /api/auth/register`, `/login`, `/logout`, `/change-password` and `GET /api/auth/me`.

**How it works**
- `hash_password()` turns a password into a one-way code with bcrypt. The database never holds the real password.
- After login, `create_access_token()` makes a **JWT**: a small signed text that says "this is user 5, until 6 pm". The server can detect any change to it.
- `get_current_user()` checks the signature, the expiry, the logout list, and that the account is still active.
- `require_role("admin")` stops everyone else with error 403. It protects a whole file of endpoints in one line.
- React also redirects people, but that is only for comfort. The backend is the real guard.

**Test it.** `pytest tests/test_auth.py`

**Questions**
- *Authentication or authorization?* Authentication asks who you are. Authorization asks what you may do.
- *Why hash and not encrypt?* Encryption can be reversed with a key. A hash cannot be reversed.
- *Can someone read a JWT?* Yes. They cannot change it without the secret, so never put private data inside.
- *Why keep the token in sessionStorage?* It survives a refresh and ends with the tab. A script running on the page could read it, so we avoid inserting raw HTML. HttpOnly cookies are a stronger option but are harder with two domains.
- *What do 401 and 403 mean?* 401: not logged in. 403: logged in, but not allowed.

**Exercise.** Change the minimum password length to 10. Look in `schemas/common.py` and `pages/public/Register.jsx`, then fix the hint texts.

---

## Module 2: Courses, enrollments and materials

**What it does.** Admins create courses and enroll students. Instructors add topics and materials.

**Files.** `api/admin.py`, `api/instructor_courses.py`, `services/access_service.py`, `services/file_service.py`. **Tables.** `courses`, `enrollments`, `topics`, `learning_materials`.

**Endpoints.** `/api/admin/courses`, `/api/admin/courses/{id}/enrollments`, `/api/instructor/materials`, `/api/student/courses`.

**How it works**
- A role is not enough. `instructor_course()` also checks that the course belongs to this instructor. `student_course()` checks the enrollment.
- `read_upload()` checks a file's extension, size and first bytes, so `virus.exe` renamed to `notes.pdf` is refused.
- `extract_text()` reads text from PDF and Word files for the AI.
- People with records cannot be deleted, because results would lose their owner. They are deactivated instead.

**Test it.** `pytest tests/test_courses.py`

**Questions**
- *Why an enrollments table?* A student has many courses and a course has many students. A many-to-many relation needs a linking table.
- *Why store files in the database?* The free server deletes its disk when it restarts. A large app would use file storage such as S3 and keep only the address.
- *What is a foreign key?* A column that points to a row in another table. The database refuses a value that does not exist.

**Exercise.** Allow `.csv` uploads. Add it to `CONTENT_TYPES` in `file_service.py` and to `ACCEPT` in `MaterialForm.jsx`.

---

## Module 3: AI question generator

**What it does.** Gemini writes questions, and the instructor decides which ones are good.

**Files.** `services/ai_service.py`, `api/instructor_questions.py`, `pages/instructor/QuestionGenerator.jsx`. **Tables.** `questions`, `question_options`.

**Endpoints.** `POST /api/instructor/questions/generate`, `PUT /questions/{id}`, `POST /questions/status`.

**How it works**
1. `_question_prompt()` writes the instructions and adds the material text if one was chosen.
2. `_ask_gemini()` sends the prompt with a **schema**, which describes the JSON we want back.
3. `validate_questions()` checks each question with the `QuestionContent` rules: four different options, one valid correct answer, an explanation. Bad questions are dropped.
4. Good questions are saved as **drafts**.
5. If the main model fails, a backup model is tried. If that fails too, the instructor sees the reason and can try again or choose the pre-written demo questions. Those are saved with `source` set to `demo_bank`, so the screen can say so. Without a key, demo questions are used directly, with a notice.

**Test it.** `pytest tests/test_questions.py`. The tests replace Gemini with a fake, so they need no key.

**Questions**
- *Why validate if we sent a schema?* AI output is outside input. It can be cut off, repeated or wrong.
- *Where is the API key?* Only in the server's environment. The browser asks our API, and our API asks Gemini.
- *Can validation prove that an answer is true?* No. It checks the shape, not the facts. That is why a person must approve.
- *What if Gemini is down?* The instructor sees why, and can try again or choose labelled demo questions.

**Exercise.** Raise the maximum from 10 to 15 questions. Look in `GenerateIn` and the number box in `QuestionGenerator.jsx`.

---

### The AI assistant (chatbot)

**What it does:** any logged-in user types a question and Gemini answers. Nothing is stored in advance.

**How it works**

1. `Assistant.jsx` keeps the conversation in the browser tab and sends the latest messages to `POST /api/chat`.
2. `api/chat.py` checks the login, the hourly limit, and that a student has no assessment running.
3. `ai_service.chat()` adds the instructions, the role and the course names, then asks Gemini. If all models fail, the API returns 503 and the page shows "Try again".

**Questions you may be asked**

- *Why send the old messages again?* Gemini does not remember earlier requests. The conversation gives it the context.
- *Why does the browser not call Gemini directly?* The API key would be visible to everyone.
- *Can a student cheat with it?* The server refuses the chat while that student's assessment is running. It cannot stop another website or phone.
- *Can the AI's answer harm the page?* No. Answers are shown as formatted text, and HTML inside them is never run.

## Module 4: Assessments and the exam

**What it does.** Instructors publish exams. Students take them against a timer that cannot be cheated.

**Files.** `services/assessment_service.py`, `services/attempt_service.py`, `pages/student/Exam.jsx`, `hooks/useCountdown.js`. **Tables.** `assessments`, `assessment_questions`, `assessment_attempts`, `student_answers`, `results`.

**Endpoints.** `POST /student/assessments/{id}/start`, `GET /student/attempts/{id}`, `PUT /student/attempts/{id}/answer`, `POST /student/attempts/{id}/submit`.

**How it works**
- `start_attempt()` saves `started_at` and `expires_at`. Calling it again returns the same attempt, so a refresh never resets the timer.
- The browser receives `seconds_remaining` and only displays it. The server checks `expires_at` on every save.
- Each click saves one answer. A refresh loads the saved answers again.
- `submit_attempt()` **locks** the attempt row. A second request waits, then sees "already submitted" and gets error 409.
- `grade_attempt()` compares each chosen option with the correct one. Unanswered means wrong.
- If the student closes the browser, `finish_expired_attempts()` grades the exam the next time someone opens a page that shows results.
- `ExamQuestion` has no `is_correct` field, so the answer cannot reach the browser by mistake.

**Test it.** `pytest tests/test_assessments.py`

**Questions**
- *What if a student changes the computer clock?* Only the display changes. The server uses its own clock.
- *How do you stop two submissions?* In three ways: the button sends once, the server locks the row, and the database allows one result per attempt.
- *Why a five-second grace time?* The automatic submit leaves the browser at zero and needs a moment to arrive.
- *Why not trust the score from the browser?* Anyone can edit a request.
- *Why no background job for expired exams?* The free server sleeps, which would stop the job. Checking when data is read always works.

**Exercise.** Add a warning at five minutes. In `Exam.jsx`, use `seconds < 300` to show a message.

---

## Module 5: Analytics and recommendations

**What it does.** Turns saved answers into charts and study advice.

**Files.** `services/analytics_service.py`, `services/recommendation_service.py`, `components/charts.jsx`. **Tables.** `results`, `student_answers`, `recommendations`.

**Endpoints.** `/admin/dashboard`, `/instructor/dashboard`, `/student/dashboard`, `/reports/analytics`, `/student/recommendations`.

**How it works**
- `topic_scores()` divides correct answers by all questions, grouped by topic. PostgreSQL does the counting.
- One set of functions serves all roles. Only the filter changes: an instructor gets `Course.instructor_id == user.id`, and a student gets their own **released** results.
- `grade_attempt()` creates a recommendation for each topic below `WEAK_TOPIC_LIMIT`, which is 50.
- The advice comes from the topic, and the materials are the ones saved under the same topic.
- The study plan is an optional extra, written by Gemini or built from a template. The screen says which.

**Test it.** `test_dashboards_match_the_database` calculates by hand and compares.

**Questions**
- *Are recommendations made by AI?* No. The rule is fixed: below 50% gives a recommendation. Only the optional study plan may use AI.
- *Why might the instructor's average differ from the student's?* Students see released results only.
- *Why calculate in SQL instead of Python?* The database counts without sending every row to the server.
- *What is GROUP BY?* It puts rows with the same value together, so each group gets one result.

**Exercise.** Change the limit to 60 and run the tests. Read which test fails and explain why. Then change it back.

---

## Module 6: The frontend

**Files to know.** `App.jsx` (all pages and role protection), `hooks/useApi.js` (loading data), `components/ui.jsx` (buttons and forms), `layouts/DashboardLayout.jsx` (menus).

**Questions**
- *What is state?* Data a component remembers. When it changes, React draws the component again.
- *What does useEffect do?* Runs code after drawing, such as loading data. Its list of dependencies decides when it runs again.
- *What is Context?* A way to share data, such as the logged-in user, with every page.
- *Why wait 300 ms while someone types in a search box?* To send one request instead of one for each letter. This is called debouncing.
- *What is CORS?* Browsers block a site from calling another domain unless that domain allows it. `main.py` allows only our frontend.

**Exercise.** Change the brand colour in `index.css` and see the whole app follow.

---

## Module 7: Database, tests and deployment

- *What is an ORM?* SQLAlchemy lets us use Python classes instead of writing SQL text. It also sends values separately from commands, which prevents SQL injection.
- *What is a migration?* A saved step that changes the tables, so every computer gets the same structure.
- *What is a transaction?* A group of changes that all succeed or all fail. The answers, the result and the recommendations are saved in one transaction.
- *Why a separate test database?* The tests delete all data.
- *Where are the secrets in production?* In the hosting service's settings, not in GitHub.

## Likely live changes in an interview

| Request | Where to go |
|---|---|
| Add a field to courses, such as credits | `models/course.py`, a migration, `schemas/course.py`, `course_service.py`, `pages/admin/Courses.jsx` |
| Change the 50% rule | `WEAK_TOPIC_LIMIT` in `recommendation_service.py`, then the chart's 50% line in `charts.jsx` |
| Add a filter | The endpoint's parameters, then a `FilterSelect` on the page |
| Fix a failing request | Browser developer tools, Network tab, read the reply, then the backend terminal |
| Add negative marking | `grade_attempt()` in `attempt_service.py` |

## Be honest about how it was built

The assignment allows AI tools but expects you to understand the code. If asked, say that you used Claude to build it, then show that you can explain and change it. "I don't know, but here is how I would find out" is better than a guess.
