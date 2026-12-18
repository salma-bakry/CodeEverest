const db = require('../db');

async function findPublished(id, connection = db) {
  const [rows] = await connection.query(
    `SELECT l.id, l.path_id AS pathId, l.title, l.summary, l.explanation, l.details, l.example_code AS exampleCode,
            l.task_text AS task, l.task_checks AS taskChecks, l.minutes, l.xp_reward AS xp, u.title AS unitTitle,
            (SELECT q.id FROM quizzes q WHERE q.lesson_id = l.id AND q.status = 'published'
               AND EXISTS (SELECT 1 FROM questions qq WHERE qq.quiz_id = q.id)) AS quizId
     FROM lessons l LEFT JOIN units u ON u.id = l.unit_id
     WHERE l.id = ? AND l.status = 'published'`,
    [id]
  );
  return rows[0] ?? null;
}

async function markOpened(userId, lessonId) {
  await db.query(
    `INSERT INTO lesson_progress (user_id, lesson_id) SELECT ?, id FROM lessons WHERE id = ? AND status = 'published'
     ON DUPLICATE KEY UPDATE last_opened_at = CURRENT_TIMESTAMP`,
    [userId, lessonId]
  );
}

async function markTaskDone(connection, userId, lessonId) {
  await connection.query(
    `INSERT INTO lesson_progress (user_id, lesson_id, task_done_at) VALUES (?, ?, CURRENT_TIMESTAMP)
     ON DUPLICATE KEY UPDATE task_done_at = COALESCE(task_done_at, CURRENT_TIMESTAMP)`,
    [userId, lessonId]
  );
}

// Keeps the best grade. `passed` also completes the lesson. grade is null for a lesson without a quiz.
async function findGrade(connection, userId, lessonId) {
  const [[row]] = await connection.query(
    'SELECT best_grade AS grade FROM lesson_progress WHERE user_id = ? AND lesson_id = ?', [userId, lessonId]);
  return row?.grade ?? null;
}

async function saveResult(connection, userId, lessonId, grade, passed) {
  await connection.query(
    `INSERT INTO lesson_progress (user_id, lesson_id, best_grade, completed_at)
     VALUES (?, ?, ?, IF(?, CURRENT_TIMESTAMP, NULL))
     ON DUPLICATE KEY UPDATE
       best_grade = IF(? IS NULL, best_grade, GREATEST(COALESCE(best_grade, 0), COALESCE(?, 0))),
       completed_at = COALESCE(completed_at, IF(?, CURRENT_TIMESTAMP, NULL))`,
    [userId, lessonId, grade, passed, grade, grade, passed]
  );
}

// "Reset progress": lessons, quizzes and their XP of one path. Playground work, the streak,
// achievements and certificates stay.
async function resetPath(connection, userId, pathId) {
  const lessons = 'SELECT id FROM lessons WHERE path_id = ?';
  const quizzes = `SELECT id FROM quizzes WHERE lesson_id IN (${lessons})`;
  await connection.query(
    `DELETE FROM xp_log WHERE user_id = ? AND (
       (source_type IN ('lesson', 'lesson_task', 'perfect_quiz') AND source_id IN (${lessons}))
       OR (source_type = 'quiz_question' AND source_id IN (SELECT id FROM questions WHERE quiz_id IN (${quizzes}))))`,
    [userId, pathId, pathId]
  );
  await connection.query(`DELETE FROM quiz_attempts WHERE user_id = ? AND quiz_id IN (${quizzes})`, [userId, pathId]);
  await connection.query(`DELETE FROM lesson_progress WHERE user_id = ? AND lesson_id IN (${lessons})`, [userId, pathId]);
}

module.exports = { findPublished, markOpened, markTaskDone, findGrade, saveResult, resetPath };
