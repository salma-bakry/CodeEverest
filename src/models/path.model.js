// A learning path as one learner sees it: the steps in order and which are done
const db = require('../db');
const { PASS_SCORE } = require('../services/learning_rules.service');

// Only published content is shown. A lesson is done when its quiz is passed,
// a challenge when one submission passed every test.
async function findSteps(userId, pathId, connection = db) {
  const [rows] = await connection.query(
    `SELECT s.id, s.is_milestone AS isMilestone,
            CASE WHEN s.lesson_id IS NOT NULL THEN 'lesson' WHEN s.quiz_id IS NOT NULL THEN 'quiz' ELSE c.kind END AS type,
            COALESCE(l.id, ql.id) AS lessonId, c.id AS challengeId,
            COALESCE(l.title, q.title, c.title) AS title,
            COALESCE(l.summary, q.summary, c.instructions) AS summary,
            l.minutes, COALESCE(l.xp_reward, c.xp_reward) AS xp, l.task_text AS task,
            un.title AS unitTitle, lp.best_grade AS grade, lp.last_opened_at AS lastOpenedAt,
            lp.task_done_at IS NOT NULL AS taskDone,
            CASE WHEN s.challenge_id IS NOT NULL
                 THEN EXISTS (SELECT 1 FROM submissions sb WHERE sb.user_id = ? AND sb.challenge_id = s.challenge_id AND sb.passed)
                 WHEN s.quiz_id IS NOT NULL THEN COALESCE(lp.best_grade, 0) >= ?
                 ELSE lp.completed_at IS NOT NULL END AS done,
            (SELECT COUNT(*) FROM questions qq JOIN quizzes qz ON qz.id = qq.quiz_id
             WHERE qz.lesson_id = l.id AND qz.status = 'published') AS questionCount
     FROM path_steps s
     LEFT JOIN lessons l ON l.id = s.lesson_id
     LEFT JOIN quizzes q ON q.id = s.quiz_id
     LEFT JOIN lessons ql ON ql.id = q.lesson_id
     LEFT JOIN challenges c ON c.id = s.challenge_id
     LEFT JOIN units un ON un.id = COALESCE(l.unit_id, ql.unit_id)
     LEFT JOIN lesson_progress lp ON lp.user_id = ? AND lp.lesson_id = COALESCE(l.id, ql.id)
     WHERE s.path_id = ? AND COALESCE(l.status, q.status, c.status) = 'published'
       AND (s.quiz_id IS NULL OR ql.status = 'published')
     ORDER BY s.position, s.id`,
    [userId, PASS_SCORE, userId, pathId]
  );
  return rows.map((row) => ({
    ...row,
    isMilestone: Boolean(row.isMilestone),
    taskDone: Boolean(row.taskDone),
    done: Boolean(row.done),
    questionCount: Number(row.questionCount),
  }));
}

// Saves the certificate when every step is done. Returns true the first time.
async function finishPathIfDone(connection, userId, pathId) {
  const steps = await findSteps(userId, pathId, connection);
  if (!steps.length || !steps.every((step) => step.done)) return false;
  await connection.query(
    `INSERT INTO enrollments (user_id, path_id, completed_at) VALUES (?, ?, CURRENT_TIMESTAMP)
     ON DUPLICATE KEY UPDATE completed_at = COALESCE(completed_at, CURRENT_TIMESTAMP)`,
    [userId, pathId]
  );
  const [result] = await connection.query(
    'INSERT IGNORE INTO certificates (user_id, path_id) VALUES (?, ?)', [userId, pathId]);
  return result.affectedRows > 0;
}

async function findCertificate(userId, pathId) {
  const [rows] = await db.query(
    'SELECT issued_at AS issuedAt FROM certificates WHERE user_id = ? AND path_id = ?', [userId, pathId]);
  return rows[0] ?? null;
}

module.exports = { findSteps, finishPathIfDone, findCertificate };
