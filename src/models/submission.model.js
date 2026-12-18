const db = require('../db');

async function create({ userId, challengeId, languageId, code, passedTests, totalTests, passed }) {
  const [result] = await db.query(
    `INSERT INTO submissions (user_id, challenge_id, language_id, code, passed_tests, total_tests, passed)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, challengeId, languageId, code, passedTests, totalTests, passed]
  );
  return result.insertId;
}

async function hasPassed(userId, challengeId) {
  const [rows] = await db.query(
    'SELECT 1 FROM submissions WHERE user_id = ? AND challenge_id = ? AND passed = TRUE LIMIT 1',
    [userId, challengeId]
  );
  return rows.length > 0;
}

async function countSolved(userId) {
  const [rows] = await db.query(
    'SELECT COUNT(DISTINCT challenge_id) AS total FROM submissions WHERE user_id = ? AND passed = TRUE',
    [userId]
  );
  return Number(rows[0].total);
}

async function findRecent(userId, limit) {
  const [rows] = await db.query(
    `SELECT s.id, c.title AS challengeTitle, s.passed, s.passed_tests AS passedTests,
            s.total_tests AS totalTests, s.created_at AS createdAt
     FROM submissions s
     JOIN challenges c ON c.id = s.challenge_id
     WHERE s.user_id = ?
     ORDER BY s.created_at DESC, s.id DESC
     LIMIT ?`,
    [userId, limit]
  );
  return rows;
}

module.exports = { create, hasPassed, countSolved, findRecent };