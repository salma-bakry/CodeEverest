-- Code Everest database. Every table the site uses is defined here.
-- Run with: npm run db:schema   (safe to repeat: it only creates tables that are missing)

-- =====================================================================
-- 1. ACCOUNTS
-- =====================================================================
CREATE TABLE IF NOT EXISTS roles (
  id   TINYINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  role_id       TINYINT UNSIGNED NOT NULL,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (role_id) REFERENCES roles(id)
);

-- Used by express-mysql-session, which chooses these column names
CREATE TABLE IF NOT EXISTS sessions (
  session_id VARCHAR(128) PRIMARY KEY,
  expires    INT UNSIGNED NOT NULL,
  data       MEDIUMTEXT,
  KEY idx_expires (expires)
);

CREATE TABLE IF NOT EXISTS permissions (
  id               SMALLINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  perm_key         VARCHAR(40) NOT NULL UNIQUE,
  label            VARCHAR(100) NOT NULL,
  locked_for_admin BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id       TINYINT UNSIGNED NOT NULL,
  permission_id SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  FOREIGN KEY (role_id) REFERENCES roles(id),
  FOREIGN KEY (permission_id) REFERENCES permissions(id)
);

-- actor_name is kept so the log still makes sense after an account is deleted
CREATE TABLE IF NOT EXISTS activity_log (
  id         INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  actor_id   INT UNSIGNED NULL,
  actor_name VARCHAR(100) NOT NULL,
  action     VARCHAR(100) NOT NULL,
  target     VARCHAR(255) NOT NULL,
  category   ENUM('Account', 'Content', 'Access', 'Security') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_created (created_at),
  FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
);

-- =====================================================================
-- 2. CONTENT
-- =====================================================================
CREATE TABLE IF NOT EXISTS programming_languages (
  id   TINYINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS challenges (
  id             INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  language_id    TINYINT UNSIGNED NOT NULL,
  title          VARCHAR(150) NOT NULL,
  instructions   TEXT NOT NULL,
  difficulty     ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'easy',
  kind           ENUM('practice', 'boss_fight') NOT NULL DEFAULT 'practice',
  starter_code   TEXT,
  example_input  VARCHAR(255),
  example_output VARCHAR(255),
  xp_reward      INT UNSIGNED NOT NULL DEFAULT 20,
  status         ENUM('draft', 'in_review', 'published') NOT NULL DEFAULT 'draft',
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (language_id) REFERENCES programming_languages(id)
);

CREATE TABLE IF NOT EXISTS test_cases (
  id              INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  challenge_id    INT UNSIGNED NOT NULL,
  input_text      TEXT,
  expected_output TEXT NOT NULL,
  is_hidden       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (challenge_id) REFERENCES challenges(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS challenge_hints (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  challenge_id INT UNSIGNED NOT NULL,
  position     TINYINT UNSIGNED NOT NULL,
  hint_text    TEXT NOT NULL,
  UNIQUE KEY uq_challenge_position (challenge_id, position),
  FOREIGN KEY (challenge_id) REFERENCES challenges(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS learning_paths (
  id          INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  language_id TINYINT UNSIGNED NOT NULL,
  author_id   INT UNSIGNED NULL,
  title       VARCHAR(150) NOT NULL,
  summary     TEXT,
  difficulty  ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'beginner',
  status      ENUM('draft', 'in_review', 'published') NOT NULL DEFAULT 'draft',
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (language_id) REFERENCES programming_languages(id),
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS units (
  id       INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  path_id  INT UNSIGNED NOT NULL,
  title    VARCHAR(150) NOT NULL,
  position SMALLINT UNSIGNED NOT NULL,
  UNIQUE KEY uq_path_position (path_id, position),
  FOREIGN KEY (path_id) REFERENCES learning_paths(id) ON DELETE CASCADE
);

-- Text columns hold plain text. `code` and **bold** marks are turned into HTML by the page.
CREATE TABLE IF NOT EXISTS lessons (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  path_id      INT UNSIGNED NULL,
  unit_id      INT UNSIGNED NULL,
  author_id    INT UNSIGNED NULL,
  title        VARCHAR(150) NOT NULL,
  summary      TEXT,
  explanation  TEXT,
  details      TEXT,                      -- "Going deeper": paragraphs split by an empty line
  example_code TEXT,
  task_text    TEXT,
  task_checks  TEXT,                      -- JSON list of patterns the task's code must match
  difficulty   ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'beginner',
  minutes      SMALLINT UNSIGNED NOT NULL DEFAULT 5,
  xp_reward    INT UNSIGNED NOT NULL DEFAULT 40,
  status       ENUM('draft', 'in_review', 'published') NOT NULL DEFAULT 'draft',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (path_id) REFERENCES learning_paths(id) ON DELETE SET NULL,
  FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE SET NULL,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
);

-- lesson_id is empty for a quiz that does not belong to one lesson
CREATE TABLE IF NOT EXISTS quizzes (
  id         INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  lesson_id  INT UNSIGNED NULL UNIQUE,
  path_id    INT UNSIGNED NULL,
  author_id  INT UNSIGNED NULL,
  title      VARCHAR(150) NOT NULL,
  summary    TEXT,
  difficulty ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'beginner',
  status     ENUM('draft', 'in_review', 'published') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
  FOREIGN KEY (path_id) REFERENCES learning_paths(id) ON DELETE SET NULL,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Quiz questions have a quiz_id. Placement questions have none:
-- language_id is then the language, or empty when the question fits every language.
CREATE TABLE IF NOT EXISTS questions (
  id            INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  quiz_id       INT UNSIGNED NULL,
  language_id   TINYINT UNSIGNED NULL,
  topic         VARCHAR(80),
  difficulty    TINYINT UNSIGNED NOT NULL DEFAULT 0,   -- 0 easy, 1 medium, 2 hard
  question_text TEXT NOT NULL,
  explanation   TEXT,
  position      SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
  FOREIGN KEY (language_id) REFERENCES programming_languages(id)
);

CREATE TABLE IF NOT EXISTS question_options (
  id          INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  question_id INT UNSIGNED NOT NULL,
  option_text VARCHAR(500) NOT NULL,
  is_correct  BOOLEAN NOT NULL DEFAULT FALSE,
  position    TINYINT UNSIGNED NOT NULL,
  UNIQUE KEY uq_question_position (question_id, position),
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
);

-- The order of a path. Each step points at one lesson, quiz or challenge.
-- is_milestone = shown as a stop on the roadmap (the mountain has 12 places).
CREATE TABLE IF NOT EXISTS path_steps (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  path_id      INT UNSIGNED NOT NULL,
  position     SMALLINT UNSIGNED NOT NULL,
  lesson_id    INT UNSIGNED NULL,
  quiz_id      INT UNSIGNED NULL,
  challenge_id INT UNSIGNED NULL,
  is_milestone BOOLEAN NOT NULL DEFAULT FALSE,
  KEY idx_path_position (path_id, position),
  FOREIGN KEY (path_id) REFERENCES learning_paths(id) ON DELETE CASCADE,
  FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
  FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
  FOREIGN KEY (challenge_id) REFERENCES challenges(id) ON DELETE CASCADE
);

-- History of status changes: submitted, published, sent back
CREATE TABLE IF NOT EXISTS content_reviews (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  content_type ENUM('path', 'lesson', 'quiz', 'challenge', 'boss_fight') NOT NULL,
  content_id   INT UNSIGNED NOT NULL,
  title        VARCHAR(150) NOT NULL,
  actor_id     INT UNSIGNED NULL,
  from_status  ENUM('draft', 'in_review', 'published') NOT NULL,
  to_status    ENUM('draft', 'in_review', 'published') NOT NULL,
  comment      TEXT,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_content (content_type, content_id),
  FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
);

-- What authors want to change on published content. It goes live when an administrator approves it.
-- An approved 'delete' also hides content that could not be removed, because students have results for it.
CREATE TABLE IF NOT EXISTS content_changes (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  content_type ENUM('path', 'lesson', 'quiz', 'challenge', 'boss_fight') NOT NULL,
  content_id   INT UNSIGNED NOT NULL,
  title        VARCHAR(150) NOT NULL,
  action       ENUM('edit', 'delete') NOT NULL,
  data         MEDIUMTEXT,                -- JSON: the new values of an edit
  state        ENUM('pending', 'sent_back', 'approved') NOT NULL DEFAULT 'pending',
  version      INT UNSIGNED NOT NULL DEFAULT 1,  -- goes up when the author changes the request
  comment      TEXT,
  author_id    INT UNSIGNED NULL,
  decided_by   INT UNSIGNED NULL,
  decided_at   TIMESTAMP NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_content (content_type, content_id),
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL
);

-- =====================================================================
-- 3. LEARNING
-- =====================================================================
CREATE TABLE IF NOT EXISTS goals (
  id    TINYINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  label VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS learner_profiles (
  user_id         INT UNSIGNED PRIMARY KEY,
  level           ENUM('beginner', 'some', 'advanced') NOT NULL,
  language_id     TINYINT UNSIGNED NOT NULL,
  path_id         INT UNSIGNED NULL,
  placement_score TINYINT UNSIGNED NOT NULL DEFAULT 0,
  daily_minutes   SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (language_id) REFERENCES programming_languages(id),
  FOREIGN KEY (path_id) REFERENCES learning_paths(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS user_goals (
  user_id INT UNSIGNED NOT NULL,
  goal_id TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, goal_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (goal_id) REFERENCES goals(id)
);

CREATE TABLE IF NOT EXISTS study_days (
  user_id     INT UNSIGNED NOT NULL,
  day_of_week ENUM('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun') NOT NULL,
  PRIMARY KEY (user_id, day_of_week),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS enrollments (
  user_id      INT UNSIGNED NOT NULL,
  path_id      INT UNSIGNED NOT NULL,
  started_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  PRIMARY KEY (user_id, path_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (path_id) REFERENCES learning_paths(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id        INT UNSIGNED NOT NULL,
  lesson_id      INT UNSIGNED NOT NULL,
  best_grade     TINYINT UNSIGNED NULL,   -- best quiz result, in percent
  completed_at   TIMESTAMP NULL,          -- set when the lesson's quiz is passed
  task_done_at   TIMESTAMP NULL,          -- set when the "Your turn" task is solved
  last_opened_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, lesson_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id             INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id        INT UNSIGNED NOT NULL,
  quiz_id        INT UNSIGNED NOT NULL,
  difficulty     TINYINT UNSIGNED NOT NULL DEFAULT 0,
  question_count TINYINT UNSIGNED NOT NULL,
  is_practice    BOOLEAN NOT NULL DEFAULT FALSE,   -- "weak points" round
  score_pct      TINYINT UNSIGNED NULL,
  xp_earned      INT UNSIGNED NOT NULL DEFAULT 0,
  started_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at    TIMESTAMP NULL,
  KEY idx_user_finished (user_id, finished_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
);

-- The questions chosen for one attempt, and the answers
CREATE TABLE IF NOT EXISTS quiz_attempt_questions (
  attempt_id  INT UNSIGNED NOT NULL,
  question_id INT UNSIGNED NOT NULL,
  position    TINYINT UNSIGNED NOT NULL,
  option_id   INT UNSIGNED NULL,
  is_correct  BOOLEAN NULL,
  answered_at TIMESTAMP NULL,
  PRIMARY KEY (attempt_id, question_id),
  FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
  FOREIGN KEY (option_id) REFERENCES question_options(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS submissions (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id      INT UNSIGNED NOT NULL,
  challenge_id INT UNSIGNED NOT NULL,
  language_id  TINYINT UNSIGNED NOT NULL,
  code         TEXT NOT NULL,
  passed_tests INT UNSIGNED NOT NULL,
  total_tests  INT UNSIGNED NOT NULL,
  passed       BOOLEAN NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (challenge_id) REFERENCES challenges(id),
  FOREIGN KEY (language_id) REFERENCES programming_languages(id)
);

-- source_type: lesson, lesson_task, quiz_question or challenge. source_id is that row's id.
CREATE TABLE IF NOT EXISTS xp_log (
  id          INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  amount      INT NOT NULL,
  source_type VARCHAR(30) NOT NULL,
  source_id   INT UNSIGNED,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS user_streaks (
  user_id            INT UNSIGNED PRIMARY KEY,
  current_streak     INT UNSIGNED NOT NULL DEFAULT 0,
  longest_streak     INT UNSIGNED NOT NULL DEFAULT 0,
  last_activity_date DATE,
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS daily_goals (
  id        INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id   INT UNSIGNED NOT NULL,
  goal_date DATE NOT NULL,
  goal_key  VARCHAR(30) NOT NULL,
  goal_text VARCHAR(120) NOT NULL,
  is_done   BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE KEY uq_user_date_key (user_id, goal_date, goal_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS achievements (
  id          SMALLINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  code        VARCHAR(40) NOT NULL UNIQUE,
  title       VARCHAR(80) NOT NULL,
  description VARCHAR(160) NOT NULL,
  icon        VARCHAR(40) NOT NULL,
  position    TINYINT UNSIGNED NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id        INT UNSIGNED NOT NULL,
  achievement_id SMALLINT UNSIGNED NOT NULL,
  earned_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, achievement_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (achievement_id) REFERENCES achievements(id)
);

CREATE TABLE IF NOT EXISTS certificates (
  id         INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  path_id    INT UNSIGNED NOT NULL,
  issued_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_path (user_id, path_id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- =====================================================================
-- 4. REPORTS
-- =====================================================================
-- Only the request is saved. The file is made again from current data on each download.
CREATE TABLE IF NOT EXISTS report_exports (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  requested_by INT UNSIGNED NULL,
  report_type  ENUM('progress', 'quiz', 'content', 'users', 'activity') NOT NULL,
  period       ENUM('7', '30', '90', 'year') NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL
);
