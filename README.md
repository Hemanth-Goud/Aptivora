# Aptivora

**AI-Powered Learning & Performance Platform.** Learn Smarter. Perform Better. Grow Further.

Aptivora helps instructors run courses, create assessments with AI-written questions and see how students perform. Students take timed online exams and get study advice for the topics they find hard. It was built for the DIGIT IT internship technical assignment, December 2026.

| | |
|---|---|
| Submitted by | KOLA HEMANTH GOUD |
| Roll number | 2311CS010341 |
| Live application | _add the Vercel address after deploying_ |
| API documentation | _add the Render address after deploying_ + `/docs` |
| Demonstration video | _add the video link_ |

![Student dashboard](frontend/src/assets/student-dashboard.png)

## Demo logins

These are fictional accounts for evaluation. Their passwords are locked so that everyone can keep using them.

| Role | Email | Password |
|---|---|---|
| Admin | admin@aptivora.demo | Admin@123 |
| Instructor | neha@aptivora.demo | Teach@123 |
| Instructor | rahul@aptivora.demo | Teach@123 |
| Student | aarav@aptivora.demo | Learn@123 |
| More students | diya, kabir, sneha, rohan, fatima (all `@aptivora.demo`) | Learn@123 |

**Quick tour:** open three browser tabs and log in with a different role in each. Every tab keeps its own login.

## Features

- **Admin:** manage students, instructors, courses, instructor assignment and enrollments. See platform analytics.
- **Instructor:** organise topics and materials, generate and approve questions, build and publish assessments, release results, follow each student.
- **Student:** study course materials, take timed exams, review results, track progress and follow recommendations.
- **AI questions:** Google Gemini writes MCQs from a topic, a difficulty level or a learning material. Every question starts as a draft and needs an instructor's approval.
- **AI assistant:** every role can type any question and get a live answer from Gemini.
- **Exam rules:** the timer is stored in the database, answers are saved one by one, and duplicate submissions are blocked twice (in code and by the database).
- **Search, filters, reports and CSV export.**

The full list, with the file that implements each requirement, is in [docs/REQUIREMENTS_CHECKLIST.md](docs/REQUIREMENTS_CHECKLIST.md).

## Technology

| Part | Tools |
|---|---|
| Frontend | React, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide icons |
| Backend | Python, FastAPI, SQLAlchemy, Pydantic, JWT, bcrypt |
| Database | PostgreSQL, Alembic migrations |
| AI | Google Gemini API, with a labelled demo-question fallback |
| Tests | pytest, Vitest, Playwright |

## Architecture

```mermaid
flowchart LR
    B["Browser: React app"] -- "JSON + login token" --> A["FastAPI"]
    A -- "SQLAlchemy" --> D[("PostgreSQL")]
    A -- "server-side API key" --> G["Google Gemini"]
```

A request passes through four layers in the backend:

1. `api/` receives the request and checks who is calling.
2. `schemas/` checks that the data is valid.
3. `services/` applies the business rules.
4. `models/` reads and writes the tables.

## Folder structure

```
aptivora/
  backend/
    app/
      api/         endpoints, grouped by role
      schemas/     shapes of requests and responses
      services/    business rules: exams, grading, AI, analytics, files
      models/      database tables
      core/        settings, passwords and tokens, rate limits
      database/    connection, demo data, demo question bank
    alembic/       database migrations
    tests/         backend tests
  frontend/
    src/
      pages/       one folder per role, plus public and shared pages
      components/  reusable parts: buttons, tables, charts, dialogs
      layouts/     sidebar and login frames
      context/     logged-in user, pop-up messages
      hooks/       loading data, filters, countdown
      services/    Axios setup and formatting
      tests/       frontend tests
  e2e/             a test that uses the whole app in a real browser
  docs/            guides
  render.yaml      backend hosting settings
```

`services/` was split from `api/` so that business rules can be read and tested without web code around them.

## Run it on your computer

**Quick start.** You need only Python. Double-click `start-aptivora.bat` on Windows, or run `python run_local.py`. It creates its own small PostgreSQL database with demo data, serves the built website and opens it in your browser. The first start downloads packages and takes a few minutes. If `frontend/dist` does not exist yet, build it once with `cd frontend`, `npm install` and `npm run build`. Its files stay in `.local/`.

**Developer setup.** You need [Python 3.12 or newer](https://www.python.org/downloads/), [Node.js 22 or newer](https://nodejs.org/) and [PostgreSQL 14 or newer](https://www.postgresql.org/download/).

### 1. Database

Open the PostgreSQL shell (`psql -U postgres`) and run:

```sql
CREATE ROLE aptivora LOGIN PASSWORD 'aptivora' CREATEDB;
CREATE DATABASE aptivora OWNER aptivora;
CREATE DATABASE aptivora_test OWNER aptivora;
```

The second database is only for tests.

### 2. Backend

Windows (Command Prompt):

```bat
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
copy .env.example .env
```

macOS or Linux:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
```

Open `backend/.env` and set `JWT_SECRET`. This command prints a good value:

```
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Then create the tables, add demo data and start the API:

```
alembic upgrade head
python -m app.database.seed
uvicorn app.main:app --reload
```

The API runs at http://localhost:8000 and its interactive documentation is at http://localhost:8000/docs.

### 3. Frontend

In a second terminal:

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

### Settings

| File | Name | Meaning |
|---|---|---|
| `backend/.env` | `DATABASE_URL` | PostgreSQL connection string |
| | `JWT_SECRET` | Signs login tokens. At least 32 random characters |
| | `CORS_ORIGINS` | Websites allowed to call the API |
| | `GEMINI_API_KEY` | Optional. Without it, labelled demo questions are used |
| | `GEMINI_MODEL` | Gemini model name |
| | `ACCESS_TOKEN_MINUTES` | Login length, 480 by default |
| | `PROTECT_DEMO_ACCOUNTS` | Locks the shared demo logins |
| `frontend/.env` | `VITE_API_URL` | API address. Not needed on your computer |

### Reset the demo data

`python -m app.database.seed --reset` **deletes everything** in the database and adds fresh demo data. Demo dates are set relative to the day you run it.

## Tests

```
cd backend && pytest          # API, permissions and business rules
cd frontend && npm test       # exam screen and route protection
python e2e/full_workflow.py   # the full three-role story in a browser (see the notes in the file)
```

The API can also be explored in Postman: import `docs/aptivora.postman_collection.json`, run a login request, and the token is reused automatically.

## Deployment

The frontend goes to Vercel, the backend to Render and the database to Neon. All three have free plans. Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Assumptions

- Public registration creates **students only**. An admin creates instructors.
- Each student may take an assessment **once**.
- An assessment's "passing marks" are marks, not a percentage.
- "Below 50% in a topic" is checked for **each attempt**. Exactly 50% does not count as below.
- Recommendations appear only after results are released, because they reveal the score.
- Releasing results closes the assessment, so nobody can start it after seeing the answers.
- An instructor may mark an assessment as a **practice quiz**. Each student then sees the result right after submitting. A student who finished could tell others the answers, so exams should leave this off.
- An edited question becomes a draft again and needs a new approval.

## Known limitations

- The **AI assistant** needs a Gemini key and has no stored answers. It can make mistakes, it does not see students' marks, and it is closed for a student during an assessment. The chat is kept only in the browser tab.
- The free Gemini plan has limits. When live AI fails, the app says why and lets the instructor try again. **Pre-written demo questions** are used only when the instructor chooses them, or when no key is set. They exist for nine topics only, ignore the selected material, and are always labelled as not being AI output.
- The free backend sleeps after 15 minutes without visitors. The next visit can take about a minute.
- Uploaded files are stored in the database (5 MB each) because the free server deletes local files. Large collections would need a file storage service.
- Text for the AI is read from PDF, DOCX, TXT and MD files. Scanned pages, PowerPoint files and images can be shared with students but not used for questions.
- Login and AI rate limits are kept in the memory of one server.
- There is no email sending, so there is no "forgot password". An admin can set a new password.
- Only multiple-choice questions with one correct answer are supported.
- The exam does not include cheating detection such as tab or camera monitoring.

## AI usage declaration

- **During development:** the source code, tests, documentation, demo content and the pre-written demo questions were produced with **Claude (Anthropic)**, an AI coding assistant, following my written specification and the assignment document.
- **Inside the application:** Google Gemini generates questions, optional study plans and the AI assistant's answers when an API key is configured. Scores, statistics and the below-50% rule are ordinary code and do not use AI.
- **Demo video:** the video is a recording of the real app on my own laptop. A script written with AI moved the mouse and typed the text. The AI answers in it are live answers from Gemini.
- **Seeded questions** in the demo database come from the pre-written bank and are labelled "Demo question, not live AI".
