# Requirement completion checklist

**Done** means it is built and covered by a test or a browser check. **Needs you** means only the candidate can finish it.

## Functional requirements (assignment section 3)

| Requirement | Status | Where |
|---|---|---|
| User authentication and role-based access | Done | `backend/app/api/auth.py`, `backend/app/api/deps.py`, `frontend/src/App.jsx` |
| Course management | Done | `backend/app/api/admin.py`, `frontend/src/pages/admin/Courses.jsx` |
| Learning material management | Done | `backend/app/api/instructor_courses.py`, `backend/app/services/file_service.py` |
| AI questions from a topic, difficulty or learning material | Done. Checked with live Gemini on 24 December 2026: topic, three difficulty levels, a note and an uploaded Word file | `backend/app/services/ai_service.py` |
| Instructor review, editing and approval | Done | `backend/app/api/instructor_questions.py`, `frontend/src/components/QuestionReview.jsx` |
| MCQ assessments with duration and passing marks | Done | `backend/app/services/assessment_service.py`, `frontend/src/pages/student/Exam.jsx` |
| Automatic grading and results | Done | `grade_attempt()` in `backend/app/services/attempt_service.py` |
| Student and instructor dashboards | Done | `frontend/src/pages/student/Dashboard.jsx`, `frontend/src/pages/instructor/Dashboard.jsx` |
| Topic-wise performance analysis | Done | `topic_scores()` in `backend/app/services/analytics_service.py` |
| Recommendations based on scores | Done | `backend/app/services/recommendation_service.py` |
| Search, filtering and reporting | Done | `backend/app/api/reports.py`, `frontend/src/pages/shared/Reports.jsx` |

## Business rules (assignment section 4)

| Rule | How it is enforced | Test |
|---|---|---|
| Students can access only their enrolled courses | Every student query is limited by `enrolled_course_ids()` | `test_enrollment_controls_course_access` |
| Timers continue after page refresh | `expires_at` is stored when the exam starts | `test_refresh_keeps_the_same_timer` |
| Duplicate submissions are prevented | Row lock and status check, plus unique rules in the database | `test_duplicate_submission_is_blocked`, `test_simultaneous_requests_create_one_attempt_and_one_result` |
| Correct answers stay hidden until release | The exam response has no field for them, and results return 403 | `test_correct_answers_are_hidden_until_release` |
| AI questions need approval before publishing | Checked when selecting and again when publishing | `test_draft_questions_cannot_be_used`, `test_publish_rechecks_approval` |
| Statistics come from real records | All numbers are SQL queries on saved results | `test_dashboards_match_the_database` |
| Below 50% in a topic gives a recommendation | Created while grading | `test_weak_topic_gets_a_recommendation_with_materials` |

## Technology (assignment section 5)

| Requirement | Status | Used |
|---|---|---|
| Frontend | Done | React |
| Backend | Done | Python with FastAPI |
| Database | Done | PostgreSQL |
| AI integration | Done. **Needs you:** add the key in the hosting settings | Google Gemini API |
| Version control | **Needs you** | GitHub repository |
| Responsive web design | Done | Every page checked at 1440 px and 390 px wide |
| Hosting | **Needs you** | Vercel, Render and Neon, prepared in `docs/DEPLOYMENT.md` |

## Submission (assignment sections 6, 7 and 8)

| Requirement | Status |
|---|---|
| Full name and roll number | **Needs you:** fill in the top of `README.md` |
| Public GitHub repository | **Needs you:** private while building, public when submitting |
| README with installation and execution steps | Done |
| Deployed URL that works without an evaluator's API key | **Needs you:** follow `docs/DEPLOYMENT.md` |
| Test logins for all three roles | Done |
| Requirement checklist, AI declaration, known limitations | Done. **Needs you:** complete the AI declaration in your own words |
| Demonstration video, 15 minutes at most, with your voice | **Needs you:** use `docs/DEMO_SCRIPT.md` |
| Demo data for all roles, courses, assessments and results | Done |
| Assumptions documented | Done, in `README.md` |
| No secrets in the repository | Done. `.env` files are ignored by Git |
| Able to explain and modify the code | **Needs you:** use `docs/STUDY_GUIDE.md` |

## Extra features

AI assistant (chatbot) for all roles, practice quizzes, study plans, CSV export, activity feed, password change, protected demo accounts, login rate limit, health check and a Postman collection.
