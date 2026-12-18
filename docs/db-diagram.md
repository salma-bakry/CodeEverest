# Code Everest database diagram

The 34 tables in `database/schema.sql`. All of them exist in the `code_everest` database. The 9 original tables were not changed. "(new)" marks the 25 tables that were added for the backend.

**When you change `schema.sql`, change this file too.** `npm run db:schema` only creates missing tables. It does not update a table that already exists.

Key markers: `PK` = primary key, `FK` = foreign key, `UK` = unique. A line between two tables shows the foreign key column. A table without columns is described in another part.

## 1. Accounts

| Table | What it holds |
|---|---|
| `roles` | student, content_author, administrator |
| `users` | Every account. `is_active = false` blocks the login |
| `sessions` (new) | Who is logged in (used by express-mysql-session) |
| `permissions` (new) | The 10 permissions on the admin Permissions tab |
| `role_permissions` (new) | Which role has which permission |
| `activity_log` (new) | Logins, content changes and administrator actions |

```mermaid
erDiagram
  ROLES ||--o{ USERS : "role_id"
  ROLES ||--o{ ROLE_PERMISSIONS : "role_id"
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : "permission_id"
  USERS |o--o{ ACTIVITY_LOG : "actor_id"

  ROLES {
    tinyint id PK
    varchar(30) name UK
  }
  USERS {
    int id PK
    tinyint role_id FK
    varchar(100) full_name
    varchar(255) email UK
    varchar(255) password_hash
    boolean is_active
    timestamp created_at
    timestamp updated_at
  }
  SESSIONS {
    varchar(128) session_id PK
    int expires
    mediumtext data "can be empty"
  }
  PERMISSIONS {
    smallint id PK
    varchar(40) perm_key UK
    varchar(100) label
    boolean locked_for_admin
  }
  ROLE_PERMISSIONS {
    tinyint role_id PK, FK
    smallint permission_id PK, FK
  }
  ACTIVITY_LOG {
    int id PK
    int actor_id FK "can be empty"
    varchar(100) actor_name
    varchar(100) action
    varchar(255) target
    enum category "Account | Content | Access | Security"
    timestamp created_at
  }
```

## 2. Content

| Table | What it holds |
|---|---|
| `programming_languages` | Python, JavaScript, C++, HTML & CSS |
| `challenges` | Practice challenges and Boss Fights (`kind`) |
| `test_cases` | Tests of a challenge, some hidden |
| `challenge_hints` (new) | Hints, the easiest first |
| `learning_paths` (new) | A path, for one language |
| `units` (new) | Groups of lessons in a path |
| `lessons` (new) | Lesson text, example and "Your turn" task |
| `quizzes` (new) | One quiz per lesson |
| `questions` (new) | Quiz questions, and placement questions (no `quiz_id`) |
| `question_options` (new) | The answers of a question |
| `path_steps` (new) | The order of a path, and which steps are roadmap stops |
| `content_reviews` (new) | History: submitted, published, sent back with a comment |

```mermaid
erDiagram
  PROGRAMMING_LANGUAGES ||--o{ CHALLENGES : "language_id"
  CHALLENGES ||--o{ TEST_CASES : "challenge_id"
  CHALLENGES ||--o{ CHALLENGE_HINTS : "challenge_id"
  PROGRAMMING_LANGUAGES ||--o{ LEARNING_PATHS : "language_id"
  USERS |o--o{ LEARNING_PATHS : "author_id"
  LEARNING_PATHS ||--o{ UNITS : "path_id"
  LEARNING_PATHS |o--o{ LESSONS : "path_id"
  UNITS |o--o{ LESSONS : "unit_id"
  USERS |o--o{ LESSONS : "author_id"
  LESSONS |o--o| QUIZZES : "lesson_id"
  LEARNING_PATHS |o--o{ QUIZZES : "path_id"
  USERS |o--o{ QUIZZES : "author_id"
  QUIZZES |o--o{ QUESTIONS : "quiz_id"
  PROGRAMMING_LANGUAGES |o--o{ QUESTIONS : "language_id"
  QUESTIONS ||--o{ QUESTION_OPTIONS : "question_id"
  LEARNING_PATHS ||--o{ PATH_STEPS : "path_id"
  LESSONS |o--o{ PATH_STEPS : "lesson_id"
  QUIZZES |o--o{ PATH_STEPS : "quiz_id"
  CHALLENGES |o--o{ PATH_STEPS : "challenge_id"
  USERS |o--o{ CONTENT_REVIEWS : "actor_id"

  PROGRAMMING_LANGUAGES {
    tinyint id PK
    varchar(30) name UK
  }
  CHALLENGES {
    int id PK
    tinyint language_id FK
    varchar(150) title
    text instructions
    enum difficulty "easy | medium | hard"
    enum kind "practice | boss_fight"
    text starter_code "can be empty"
    varchar(255) example_input "can be empty"
    varchar(255) example_output "can be empty"
    int xp_reward
    enum status "draft | in_review | published"
    timestamp created_at
  }
  TEST_CASES {
    int id PK
    int challenge_id FK
    text input_text "can be empty"
    text expected_output
    boolean is_hidden
    timestamp created_at
  }
  CHALLENGE_HINTS {
    int id PK
    int challenge_id FK
    tinyint position
    text hint_text
  }
  LEARNING_PATHS {
    int id PK
    tinyint language_id FK
    int author_id FK "can be empty"
    varchar(150) title
    text summary "can be empty"
    enum difficulty "beginner | intermediate | advanced"
    enum status "draft | in_review | published"
    timestamp created_at
    timestamp updated_at
  }
  UNITS {
    int id PK
    int path_id FK
    varchar(150) title
    smallint position
  }
  LESSONS {
    int id PK
    int path_id FK "can be empty"
    int unit_id FK "can be empty"
    int author_id FK "can be empty"
    varchar(150) title
    text summary "can be empty"
    text explanation "can be empty"
    text details "can be empty"
    text example_code "can be empty"
    text task_text "can be empty"
    text task_checks "can be empty"
    enum difficulty "beginner | intermediate | advanced"
    smallint minutes
    int xp_reward
    enum status "draft | in_review | published"
    timestamp created_at
    timestamp updated_at
  }
  QUIZZES {
    int id PK
    int lesson_id FK, UK "can be empty"
    int path_id FK "can be empty"
    int author_id FK "can be empty"
    varchar(150) title
    text summary "can be empty"
    enum difficulty "beginner | intermediate | advanced"
    enum status "draft | in_review | published"
    timestamp created_at
    timestamp updated_at
  }
  QUESTIONS {
    int id PK
    int quiz_id FK "can be empty"
    tinyint language_id FK "can be empty"
    varchar(80) topic "can be empty"
    tinyint difficulty
    text question_text
    text explanation "can be empty"
    smallint position
  }
  QUESTION_OPTIONS {
    int id PK
    int question_id FK
    varchar(500) option_text
    boolean is_correct
    tinyint position
  }
  PATH_STEPS {
    int id PK
    int path_id FK
    smallint position
    int lesson_id FK "can be empty"
    int quiz_id FK "can be empty"
    int challenge_id FK "can be empty"
    boolean is_milestone
  }
  CONTENT_REVIEWS {
    int id PK
    enum content_type "path | lesson | quiz | challenge | boss_fight"
    int content_id
    varchar(150) title
    int actor_id FK "can be empty"
    enum from_status "draft | in_review | published"
    enum to_status "draft | in_review | published"
    text comment "can be empty"
    timestamp created_at
  }
```

## 3. Learning

| Table | What it holds |
|---|---|
| `goals` (new) | The goals to choose from while getting started |
| `learner_profiles` (new) | Level, language, path and daily minutes |
| `user_goals` (new) | Chosen goals |
| `study_days` (new) | Chosen study days |
| `enrollments` (new) | When a learner started and finished a path |
| `lesson_progress` (new) | Best grade, completed, task solved, last opened |
| `quiz_attempts` (new) | Every quiz that was started |
| `quiz_attempt_questions` (new) | The questions of an attempt with the answers |
| `submissions` | Code that was submitted for a challenge |
| `xp_log` | Every time XP was earned. The total is the sum |
| `user_streaks` | Current and longest streak |
| `daily_goals` (new) | The dashboard's goals of one day |
| `achievements` (new) | The 8 achievements |
| `user_achievements` (new) | Who earned what |
| `certificates` | Finished paths |

```mermaid
erDiagram
  USERS ||--o| LEARNER_PROFILES : "user_id"
  PROGRAMMING_LANGUAGES ||--o{ LEARNER_PROFILES : "language_id"
  LEARNING_PATHS |o--o{ LEARNER_PROFILES : "path_id"
  USERS ||--o{ USER_GOALS : "user_id"
  GOALS ||--o{ USER_GOALS : "goal_id"
  USERS ||--o{ STUDY_DAYS : "user_id"
  USERS ||--o{ ENROLLMENTS : "user_id"
  LEARNING_PATHS ||--o{ ENROLLMENTS : "path_id"
  USERS ||--o{ LESSON_PROGRESS : "user_id"
  LESSONS ||--o{ LESSON_PROGRESS : "lesson_id"
  USERS ||--o{ QUIZ_ATTEMPTS : "user_id"
  QUIZZES ||--o{ QUIZ_ATTEMPTS : "quiz_id"
  QUIZ_ATTEMPTS ||--o{ QUIZ_ATTEMPT_QUESTIONS : "attempt_id"
  QUESTIONS ||--o{ QUIZ_ATTEMPT_QUESTIONS : "question_id"
  QUESTION_OPTIONS |o--o{ QUIZ_ATTEMPT_QUESTIONS : "option_id"
  USERS ||--o{ SUBMISSIONS : "user_id"
  CHALLENGES ||--o{ SUBMISSIONS : "challenge_id"
  PROGRAMMING_LANGUAGES ||--o{ SUBMISSIONS : "language_id"
  USERS ||--o{ XP_LOG : "user_id"
  USERS ||--o| USER_STREAKS : "user_id"
  USERS ||--o{ DAILY_GOALS : "user_id"
  USERS ||--o{ USER_ACHIEVEMENTS : "user_id"
  ACHIEVEMENTS ||--o{ USER_ACHIEVEMENTS : "achievement_id"
  USERS ||--o{ CERTIFICATES : "user_id"

  GOALS {
    tinyint id PK
    varchar(60) label UK
  }
  LEARNER_PROFILES {
    int user_id PK, FK
    enum level "beginner | some | advanced"
    tinyint language_id FK
    int path_id FK "can be empty"
    tinyint placement_score
    smallint daily_minutes
    timestamp created_at
    timestamp updated_at
  }
  USER_GOALS {
    int user_id PK, FK
    tinyint goal_id PK, FK
  }
  STUDY_DAYS {
    int user_id PK, FK
    enum day_of_week PK "Mon | Tue | Wed | Thu | Fri | Sat | Sun"
  }
  ENROLLMENTS {
    int user_id PK, FK
    int path_id PK, FK
    timestamp started_at
    timestamp completed_at "can be empty"
  }
  LESSON_PROGRESS {
    int user_id PK, FK
    int lesson_id PK, FK
    tinyint best_grade "can be empty"
    timestamp completed_at "can be empty"
    timestamp task_done_at "can be empty"
    timestamp last_opened_at
  }
  QUIZ_ATTEMPTS {
    int id PK
    int user_id FK
    int quiz_id FK
    tinyint difficulty
    tinyint question_count
    boolean is_practice
    tinyint score_pct "can be empty"
    int xp_earned
    timestamp started_at
    timestamp finished_at "can be empty"
  }
  QUIZ_ATTEMPT_QUESTIONS {
    int attempt_id PK, FK
    int question_id PK, FK
    tinyint position
    int option_id FK "can be empty"
    boolean is_correct "can be empty"
    timestamp answered_at "can be empty"
  }
  SUBMISSIONS {
    int id PK
    int user_id FK
    int challenge_id FK
    tinyint language_id FK
    text code
    int passed_tests
    int total_tests
    boolean passed
    timestamp created_at
  }
  XP_LOG {
    int id PK
    int user_id FK
    int amount
    varchar(30) source_type
    int source_id "can be empty"
    timestamp created_at
  }
  USER_STREAKS {
    int user_id PK, FK
    int current_streak
    int longest_streak
    date last_activity_date "can be empty"
    timestamp created_at
  }
  DAILY_GOALS {
    int id PK
    int user_id FK
    date goal_date
    varchar(30) goal_key
    varchar(120) goal_text
    boolean is_done
  }
  ACHIEVEMENTS {
    smallint id PK
    varchar(40) code UK
    varchar(80) title
    varchar(160) description
    varchar(40) icon
    tinyint position
  }
  USER_ACHIEVEMENTS {
    int user_id PK, FK
    smallint achievement_id PK, FK
    timestamp earned_at
  }
  CERTIFICATES {
    int id PK
    int user_id FK
    int path_id
    timestamp issued_at
    timestamp created_at
  }
```

## 4. Reports

| Table | What it holds |
|---|---|
| `report_exports` (new) | Reports an administrator asked for |

```mermaid
erDiagram
  USERS |o--o{ REPORT_EXPORTS : "requested_by"

  REPORT_EXPORTS {
    int id PK
    int requested_by FK "can be empty"
    enum report_type "progress | quiz | content | users | activity"
    enum period "7 | 30 | 90 | year"
    timestamp created_at
  }
```

## Rules that are easy to miss

- **Ids do not follow the order in which rows were added** (TiDB gives them out in blocks). Sort by `position` or `created_at`, never by `id`.
- **Times are saved in UTC.** The server and the browser change them to local time. A streak day follows the time zone of the server.
- **A step points at one thing:** each row of `path_steps` has a `lesson_id`, a `quiz_id` or a `challenge_id`.
- **Status:** `draft` → `in_review` → `published`. "Sent back" is a draft whose last row in `content_reviews` goes from `in_review` to `draft`.
- **Lesson text is plain text.** The page turns `\`code\`` and `**bold**` into HTML after escaping it, so nobody can add a script.
- **Deleting an account** also deletes its profile and progress. The database refuses when the account has XP, submissions, a streak or a certificate. Deactivate it instead.

## Numbers that are calculated, not saved

| Number | How |
|---|---|
| Total XP | Sum of `xp_log.amount`. One reason (`source_type` + `source_id`) pays once |
| Level | `FLOOR(XP / 200) + 1` |
| Lesson completed | Quiz result of 60% or more (`lesson_progress.completed_at`) |
| Roadmap stop | The first step that is not done is "current". Later Boss Fights stay locked until the steps before them are done |
| Certificate | Every published step of the path is done |
| Learning time | Estimated from the minutes of the finished lessons |
