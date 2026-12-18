const db = require('../db');

async function addXp(userId, amount, sourceType, sourceId) {
  await db.query(
    'INSERT INTO xp_log (user_id, amount, source_type, source_id) VALUES (?, ?, ?, ?)',
    [userId, amount, sourceType, sourceId]
  );
}

async function getTotalXp(userId) {
  const [rows] = await db.query(
    'SELECT COALESCE(SUM(amount), 0) AS total FROM xp_log WHERE user_id = ?',
    [userId]
  );
  return Number(rows[0].total);
}

// DATE_FORMAT returns the date as plain text, which is what updateStreak expects.
async function getStreak(userId) {
  const [rows] = await db.query(
    `SELECT current_streak AS currentStreak, longest_streak AS longestStreak,
            DATE_FORMAT(last_activity_date, '%Y-%m-%d') AS lastActivityDate
     FROM user_streaks WHERE user_id = ?`,
    [userId]
  );
  return rows[0] || null;
}

async function saveStreak(userId, { currentStreak, longestStreak, lastActivityDate }) {
  await db.query(
    `INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_activity_date)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE current_streak = VALUES(current_streak),
                             longest_streak = VALUES(longest_streak),
                             last_activity_date = VALUES(last_activity_date)`,
    [userId, currentStreak, longestStreak, lastActivityDate]
  );
}

module.exports = { addXp, getTotalXp, getStreak, saveStreak };