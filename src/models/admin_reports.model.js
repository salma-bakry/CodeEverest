const db = require('../db');
const content = require('./content.model');
const { PASS_SCORE } = require('../services/learning_rules.service');

// Totals for the admin dashboard
async function getUserTotals() {
  const [[totals]] = await db.query(`
    SELECT COUNT(*) AS totalUsers,
           COUNT(CASE WHEN is_active THEN 1 END) AS activeUsers,
           COUNT(CASE WHEN created_at >= NOW() - INTERVAL 7 DAY THEN 1 END) AS newUsersLast7Days
    FROM users`);
  return totals;
}

async function countUsersByRole() {
  const [rows] = await db.query(`
    SELECT r.name AS role, COUNT(u.id) AS total
    FROM roles r
    LEFT JOIN users u ON u.role_id = r.id
    GROUP BY r.id, r.name
    ORDER BY r.id`);
  return rows;
}

async function findRecentRegistrations(limit) {
  const [rows] = await db.query(`
    SELECT full_name AS fullName, email, created_at AS createdAt
    FROM users
    ORDER BY created_at DESC, id DESC
    LIMIT ?`, [limit]);
  return rows;
}

async function getDashboardTotals(since) {
  const quizzes = 'FROM quiz_attempts WHERE finished_at >= ? AND NOT is_practice';
  const [[totals]] = await db.query(
    `SELECT (SELECT COUNT(*) FROM users) AS totalUsers,
            (SELECT COUNT(*) FROM users WHERE created_at >= ?) AS newUsers,
            (SELECT COUNT(*) FROM lesson_progress WHERE completed_at IS NOT NULL) AS lessonsCompleted,
            (SELECT COUNT(*) FROM lesson_progress WHERE completed_at >= ?) AS newLessonsCompleted,
            (SELECT COUNT(*) ${quizzes}) AS quizzes,
            (SELECT COUNT(*) ${quizzes} AND score_pct >= ?) AS passed`,
    [since, since, since, since, PASS_SCORE]
  );
  return totals;
}

// Who studied in which hour: { userId, hour } (hour = hours since 1970, the same in every time zone)
async function findStudyHours(since) {
  const hour = (column) => `FLOOR(UNIX_TIMESTAMP(${column}) / 3600) AS hour`;
  const [rows] = await db.query(
    `SELECT user_id AS userId, ${hour('created_at')} FROM xp_log WHERE created_at >= ?
     UNION SELECT user_id, ${hour('started_at')} FROM quiz_attempts WHERE started_at >= ?
     UNION SELECT user_id, ${hour('created_at')} FROM submissions WHERE created_at >= ?
     UNION SELECT user_id, ${hour('last_opened_at')} FROM lesson_progress WHERE last_opened_at >= ?`,
    [since, since, since, since]
  );
  return rows;
}

// Completed lessons of everyone who follows each published path
async function findPathCompletion() {
  const [rows] = await db.query(
    `SELECT p.title,
            (SELECT COUNT(*) FROM learner_profiles lp WHERE lp.path_id = p.id) AS learners,
            (SELECT COUNT(*) FROM path_steps s JOIN lessons l ON l.id = s.lesson_id AND l.status = 'published' WHERE s.path_id = p.id) AS lessons,
            (SELECT COUNT(*) FROM path_steps s JOIN lessons l ON l.id = s.lesson_id AND l.status = 'published'
             JOIN lesson_progress g ON g.lesson_id = l.id AND g.completed_at IS NOT NULL
             JOIN learner_profiles lp ON lp.user_id = g.user_id AND lp.path_id = p.id WHERE s.path_id = p.id) AS completed
     FROM learning_paths p WHERE p.status = 'published' ORDER BY p.title`
  );
  return rows;
}

async function findContentActivity(limit) {
  const [rows] = await db.query(
    `SELECT actor_name AS actor, action, target, created_at AS createdAt FROM activity_log
     WHERE category = 'Content' ORDER BY created_at DESC, id DESC LIMIT ?`, [limit]);
  return rows;
}

/* ---------- CSV reports. Column names match report_types.service.js ---------- */

// since = null: every account
async function findUsersForExport(since = null) {
  const [rows] = await db.query(`
    SELECT u.id, u.full_name AS fullName, u.email, r.name AS role,
           CASE WHEN u.is_active THEN 'Active' ELSE 'Inactive' END AS status,
           u.created_at AS createdAt
    FROM users u
    JOIN roles r ON r.id = u.role_id
    WHERE ? IS NULL OR u.created_at >= ?
    ORDER BY u.id`, [since, since]);
  return rows;
}

async function findProgress(since) {
  const [rows] = await db.query(
    `SELECT u.id, u.full_name AS fullName, u.email, p.title AS path,
            (SELECT COUNT(*) FROM lesson_progress g WHERE g.user_id = u.id AND g.completed_at >= ?) AS lessons,
            (SELECT COALESCE(SUM(amount), 0) FROM xp_log x WHERE x.user_id = u.id AND x.created_at >= ?) AS xp,
            (SELECT COALESCE(SUM(amount), 0) FROM xp_log x WHERE x.user_id = u.id) AS totalXp,
            COALESCE(s.longest_streak, 0) AS longestStreak, s.last_activity_date AS lastDay
     FROM users u JOIN roles r ON r.id = u.role_id
     LEFT JOIN learner_profiles lp ON lp.user_id = u.id LEFT JOIN learning_paths p ON p.id = lp.path_id
     LEFT JOIN user_streaks s ON s.user_id = u.id
     WHERE r.name = 'student' ORDER BY u.id`, [since, since]);
  return rows;
}

async function findQuizResults(since) {
  const [rows] = await db.query(
    `SELECT q.id, q.title, p.title AS path, COUNT(*) AS attempts, COUNT(DISTINCT a.user_id) AS learners,
            ROUND(AVG(a.score_pct)) AS average, ROUND(100 * AVG(a.score_pct >= ?)) AS passRate
     FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id LEFT JOIN learning_paths p ON p.id = q.path_id
     WHERE a.finished_at >= ? AND NOT a.is_practice
     GROUP BY q.id, q.title, p.title ORDER BY p.title, q.title`, [PASS_SCORE, since]);
  return rows;
}

async function findActivity(since) {
  const [rows] = await db.query(
    `SELECT created_at AS createdAt, actor_name AS actor, action, target, category
     FROM activity_log WHERE created_at >= ? ORDER BY created_at DESC, id DESC`, [since]);
  return rows;
}

const ROWS = {
  progress: findProgress,
  quiz: findQuizResults,
  content: async (since) => (await content.findAll()).filter((item) => item.updatedAt >= since),
  users: findUsersForExport,
  activity: findActivity,
};
const findRows = (type, since) => ROWS[type](since);

async function saveExport({ userId, type, period }) {
  const [result] = await db.query(
    'INSERT INTO report_exports (requested_by, report_type, period) VALUES (?, ?, ?)', [userId, type, period]);
  return result.insertId;
}

const SELECT_EXPORT = `
  SELECT e.id, e.report_type AS type, e.period, e.created_at AS createdAt, u.full_name AS requestedBy
  FROM report_exports e LEFT JOIN users u ON u.id = e.requested_by`;

async function findExports(limit) {
  const [rows] = await db.query(`${SELECT_EXPORT} ORDER BY e.created_at DESC, e.id DESC LIMIT ?`, [limit]);
  return rows;
}

async function findExport(id) {
  const [rows] = await db.query(`${SELECT_EXPORT} WHERE e.id = ?`, [id]);
  return rows[0] ?? null;
}

module.exports = {
  getUserTotals,
  countUsersByRole,
  findRecentRegistrations,
  getDashboardTotals,
  findStudyHours,
  findPathCompletion,
  findContentActivity,
  findUsersForExport,
  findRows,
  saveExport,
  findExports,
  findExport,
};
