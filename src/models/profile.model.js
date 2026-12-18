const db = require('../db');

async function findLanguageId(name) {
  const [rows] = await db.query('SELECT id FROM programming_languages WHERE name = ?', [name]);
  return rows[0]?.id ?? null;
}

// Everything the profile page can offer
async function findOptions() {
  const [[languages], [goals]] = await Promise.all([
    db.query('SELECT name FROM programming_languages ORDER BY id'),
    db.query('SELECT label FROM goals ORDER BY id'),
  ]);
  return { languages: languages.map((l) => l.name), goals: goals.map((g) => g.label) };
}

async function findChoices(userId) {
  const [[goals], [days]] = await Promise.all([
    db.query('SELECT g.label FROM user_goals ug JOIN goals g ON g.id = ug.goal_id WHERE ug.user_id = ? ORDER BY g.id', [userId]),
    db.query('SELECT day_of_week AS day FROM study_days WHERE user_id = ? ORDER BY day_of_week', [userId]),
  ]);
  return { goals: goals.map((g) => g.label), days: days.map((d) => d.day) };
}

// Saves the learning preferences of onboarding and the profile page
async function save(connection, userId, { level, placementScore, languageId, pathId, minutes, goals, days }) {
  await connection.query(
    `INSERT INTO learner_profiles (user_id, level, placement_score, language_id, path_id, daily_minutes)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE level = VALUES(level), placement_score = VALUES(placement_score),
       language_id = VALUES(language_id), path_id = VALUES(path_id), daily_minutes = VALUES(daily_minutes)`,
    [userId, level, placementScore, languageId, pathId, minutes]
  );
  if (pathId) {
    await connection.query('INSERT IGNORE INTO enrollments (user_id, path_id) VALUES (?, ?)', [userId, pathId]);
  }

  await connection.query('DELETE FROM user_goals WHERE user_id = ?', [userId]);
  if (goals.length) {
    await connection.query(
      'INSERT INTO user_goals (user_id, goal_id) SELECT ?, id FROM goals WHERE label IN (?)', [userId, goals]);
  }
  await connection.query('DELETE FROM study_days WHERE user_id = ?', [userId]);
  if (days.length) {
    await connection.query('INSERT INTO study_days (user_id, day_of_week) VALUES ?', [days.map((day) => [userId, day])]);
  }
}

module.exports = { findLanguageId, findOptions, findChoices, save };
