# Database guide

The database has 15 tables. The models are in `backend/app/models/`, and Alembic creates the real tables from `backend/alembic/versions/`.

```mermaid
erDiagram
    users ||--o{ courses : teaches
    users ||--o{ enrollments : joins
    courses ||--o{ enrollments : has
    courses ||--o{ topics : has
    topics ||--o{ learning_materials : has
    topics ||--o{ questions : has
    questions ||--|{ question_options : has
    courses ||--o{ assessments : has
    assessments ||--o{ assessment_questions : contains
    questions ||--o{ assessment_questions : "used in"
    assessments ||--o{ assessment_attempts : receives
    users ||--o{ assessment_attempts : takes
    assessment_attempts ||--o{ student_answers : has
    assessment_attempts ||--o| results : gets
    assessment_attempts ||--o{ recommendations : creates
    topics ||--o{ recommendations : about
```

| Table | What it stores |
|---|---|
| `users` | All three roles, with a password hash |
| `courses` | Course details and the assigned instructor |
| `enrollments` | Which student is in which course |
| `topics` | Parts of a course, with advice for weak students |
| `learning_materials` | Notes, links and uploaded files |
| `questions` | Question text, difficulty, status and source |
| `question_options` | Four options, one marked correct |
| `assessments` | Exam settings and status |
| `assessment_questions` | Which questions are in which exam |
| `assessment_attempts` | One student's sitting, with start and expiry time |
| `student_answers` | The chosen option for each question |
| `results` | Score, percentage and pass or fail |
| `recommendations` | Weak topics and the advice given |
| `activity_logs` | The "Recent activity" lists |
| `revoked_tokens` | Logins that were logged out early |

There is no notifications table. Dashboards already show open assessments and new results, so it would repeat existing data.

## Rules the database enforces by itself

| Rule | Name |
|---|---|
| One account per email | unique `users.email` |
| A student joins a course once | `uq_enrollment_student_course` |
| One attempt per student per assessment | `uq_attempt_assessment_student` |
| One answer per question in an attempt | `uq_answer_attempt_question` |
| One result per attempt | unique `results.attempt_id` |
| Only one correct option per question | `uq_one_correct_option` |
| Passing marks cannot exceed total marks | `ck_assessment_passing` |

These matter because two requests can arrive at the same moment. Code that checks first and saves later can be too slow, but a unique rule never is.

## Migrations

A migration is a saved change to the table structure. After editing a model:

```
alembic revision --autogenerate -m "describe the change"
alembic upgrade head
```

Read the generated file before running the second command. `alembic downgrade -1` undoes the last change.
