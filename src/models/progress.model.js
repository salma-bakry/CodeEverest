const db = require('../db');
const { XP } = require('../services/learning_rules.service');

const MAX_QUIZ_MINUTES = 15;      // a quiz left open overnight must not count as hours
const CHALLENGE_MINUTES = 10;     // estimated time for a solved challenge

async function findQuizSummary(userId) {
  const [[row]] = await db.query(
    `SELECT COUNT(*) AS total, ROUND(AVG(score_pct)) AS average FROM quiz_attempts
     WHERE user_id = ? AND finished_at IS NOT NULL AND NOT is_practice`,
    [userId]
  );
  return { total: Number(row.total), average: row.average === null ? null : Number(row.average) };
}

// How well each topic is known, weakest first
async function findTopics(userId) {
  const [rows] = await db.query(
    `SELECT q.topic, ROUND(AVG(x.is_correct) * 100) AS score
     FROM quiz_attempt_questions x
     JOIN quiz_attempts a ON a.id = x.attempt_id
     JOIN questions q ON q.id = x.question_id
     WHERE a.user_id = ? AND x.answered_at IS NOT NULL AND q.topic IS NOT NULL
     GROUP BY q.topic ORDER BY score, q.topic LIMIT 4`,
    [userId]
  );
  return rows.map((r) => ({ topic: r.topic, score: Number(r.score) }));
}

// What happened since a date, newest first. minutes is an estimate.
async function findEvents(userId, { since = new Date(0), limit = 500 } = {}) {
  const [rows] = await db.query(
    `SELECT * FROM (
       SELECT 'lesson' AS type, l.title, lp.completed_at AS at, l.xp_reward AS xp, NULL AS score, l.minutes AS minutes
         FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id
         WHERE lp.user_id = ? AND lp.completed_at >= ?
       UNION ALL
       SELECT 'task', l.title, lp.task_done_at, ${XP.TASK}, NULL, 0
         FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id
         WHERE lp.user_id = ? AND lp.task_done_at >= ?
       UNION ALL
       SELECT 'quiz', z.title, a.finished_at, NULL, a.score_pct,
              GREATEST(1, LEAST(${MAX_QUIZ_MINUTES}, CEIL(TIMESTAMPDIFF(SECOND, a.started_at, a.finished_at) / 60)))
         FROM quiz_attempts a JOIN quizzes z ON z.id = a.quiz_id
         WHERE a.user_id = ? AND a.finished_at >= ?
       UNION ALL
       SELECT 'challenge', c.title, MIN(s.created_at), MIN(c.xp_reward), NULL, ${CHALLENGE_MINUTES}
         FROM submissions s JOIN challenges c ON c.id = s.challenge_id
         WHERE s.user_id = ? AND s.passed
         GROUP BY c.id, c.title HAVING MIN(s.created_at) >= ?
     ) events ORDER BY at DESC LIMIT ?`,
    [userId, since, userId, since, userId, since, userId, since, limit]
  );
  return rows.map((r) => ({ ...r, minutes: Number(r.minutes) }));
}

async function findAchievements(userId) {
  const [rows] = await db.query(
    `SELECT a.code, a.title, a.description, a.icon, ua.earned_at AS earnedAt FROM achievements a
     LEFT JOIN user_achievements ua ON ua.achievement_id = a.id AND ua.user_id = ?
     ORDER BY a.position`,
    [userId]
  );
  return rows;
}

// Creates today's goals the first time they are needed, then returns them
async function findDailyGoals(userId, day, goals) {
  await db.query('INSERT IGNORE INTO daily_goals (user_id, goal_date, goal_key, goal_text) VALUES ?', [
    goals.map((goal) => [userId, day, goal.key, goal.text]),
  ]);
  const [rows] = await db.query(
    `SELECT id, goal_text AS text, is_done AS done FROM daily_goals
     WHERE user_id = ? AND goal_date = ? ORDER BY id`,
    [userId, day]
  );
  return rows.map((r) => ({ ...r, done: Boolean(r.done) }));
}

// False when the goal does not exist or belongs to someone else
async function setGoalDone(userId, goalId, done) {
  const [result] = await db.query(
    'UPDATE daily_goals SET is_done = ? WHERE id = ? AND user_id = ?', [done, goalId, userId]);
  return result.affectedRows > 0;
}

module.exports = { findQuizSummary, findTopics, findEvents, findAchievements, findDailyGoals, setGoalDone };
