# Demonstration script (under 15 minutes)

**Before recording:** open the live site five minutes early so the server is awake. Open three tabs and log in as `admin`, `neha` and `sneha`. Open the code in your editor. Say things in your own words. This is a guide, not a text to read aloud.

| Time | Show | Say |
|---|---|---|
| 0:00 | Landing page | Your name and roll number. Aptivora helps instructors create assessments and helps students learn from the results. |
| 0:45 | README architecture picture | React in the browser talks to FastAPI. FastAPI talks to PostgreSQL and Gemini. The browser never talks to the database or holds the AI key. |
| 1:45 | **Admin tab.** Dashboard, Students, Courses | Every number is a query on saved records. Create a course, assign Neha as instructor and enroll Sneha. |
| 3:15 | **Neha's tab.** My courses, then the Python course | Topics group the materials. Open a note. Point to the revision advice, which weak students will see. |
| 4:00 | AI question generator. Python course, a topic, 2 questions | Read the notice aloud: it says whether Gemini or the demo bank was used. The questions are drafts. Edit one, then approve both. |
| 5:30 | New assessment, "Pick for me", tick **Practice quiz**, publish | Only approved questions can be chosen. The backend checks again when publishing. |
| 6:30 | **Sneha's tab.** Start the new quiz | Answer one question, then **refresh the page**. The timer continues and the answer is still there, because both are in the database. |
| 7:30 | Submit with some wrong answers | The server calculated this score. Show topic scores, explanations and a recommendation. |
| 8:30 | Neha: Assessments, "Functions Checkpoint", **Release results** | Until now, students could not see these scores. The API returned 403. |
| 9:15 | Neha: Results and reports | Search, filter and export the CSV file. |
| 9:45 | `docs/DATABASE.md`, then editor: `models/assessment.py`, class `AssessmentAttempt` | Show how users, courses, questions, attempts and results are linked. `expires_at` drives the timer. The unique rule allows one attempt per student. |
| 10:45 | Editor: `services/attempt_service.py`, `submit_attempt()` and `grade_attempt()` | Lock the row, check the status, check the time, mark the answers, save the result, add recommendations below 50%. |
| 12:00 | Editor: `services/ai_service.py` | Ask Gemini for JSON, validate each question, and fall back honestly when it fails. |
| 12:40 | Editor: `frontend/src/pages/student/Exam.jsx`, function `choose()` | The frontend: React shows the question, and Axios saves each answer to the API at once. |
| 13:10 | Editor: `api/deps.py`, `require_role()`. In the student tab, type `/admin` in the address | The page redirects, and the backend also refuses the request. |
| 13:45 | Terminal: `pytest` | The tests cover the business rules, including eight submissions at the same moment. |
| 14:15 | README limitations and AI declaration | State the limitations and how you used AI. Thank the evaluators. |

**If the AI is unavailable while recording:** continue. The notice explains why, and this shows the fallback working.

**After recording:** upload the video as unlisted or public, then open the link in a private window to check it.
