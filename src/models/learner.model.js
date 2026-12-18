// The learner: profile, chosen path, XP, streak and achievements
const db = require('../db');
const { dayKey, daysFromNow } = require('../services/date.service');
const { currentStreak, levelFor } = require('../services/learning_rules.service');

// Runs `work` in a transaction that locks this user's row, so two requests of the same
// user happen one after the other and XP is never paid twice.
// (db.js sets READ COMMITTED, which this needs.)
async function withUserLock(userId, work) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [userId]);
    const result = await work(connection);
    if (result?.status >= 400) await connection.rollback(); // the work found a problem
    else await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function findLearner(userId) {
  const [[row]] = await db.query(
    `SELECT u.id, u.full_name AS fullName, u.email,
            p.level, p.placement_score AS placementScore, p.daily_minutes AS dailyMinutes,
            p.language_id AS languageId, l.name AS language,
            lp.id AS pathId, lp.title AS pathTitle, lp.status AS pathStatus,
            (SELECT COALESCE(SUM(amount), 0) FROM xp_log x WHERE x.user_id = u.id) AS xp,
            s.current_streak AS streak, s.longest_streak AS longestStreak, s.last_activity_date AS lastDay
     FROM users u
     LEFT JOIN learner_profiles p ON p.user_id = u.id
     LEFT JOIN programming_languages l ON l.id = p.language_id
     LEFT JOIN learning_paths lp ON lp.id = p.path_id
     LEFT JOIN user_streaks s ON s.user_id = u.id
     WHERE u.id = ?`,
    [userId]
  );
  if (!row) return null;

  const xp = Number(row.xp);
  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    hasProfile: row.languageId !== null,
    level: row.level,
    placementScore: row.placementScore,
    dailyMinutes: row.dailyMinutes,
    languageId: row.languageId,
    language: row.language,
    path: row.pathStatus === 'published' ? { id: row.pathId, title: row.pathTitle } : null,
    xp,
    xpLevel: levelFor(xp),
    streak: currentStreak(row.streak ?? 0, row.lastDay, dayKey(), dayKey(daysFromNow(-1))),
    longestStreak: row.longestStreak ?? 0,
  };
}

// The published path of a language that fits best. Null when there is none yet.
async function findPath(languageId, difficulty, connection = db) {
  const [rows] = await connection.query(
    `SELECT id, title FROM learning_paths WHERE language_id = ? AND status = 'published'
     ORDER BY difficulty = ? DESC, FIELD(difficulty, 'beginner', 'intermediate', 'advanced'), id LIMIT 1`,
    [languageId, difficulty]
  );
  return rows[0] ?? null;
}

// The languages with "ready": students can start there, because a path with a lesson is published
async function findLanguages() {
  const [rows] = await db.query(
    `SELECT l.id, l.name, EXISTS (
       SELECT 1 FROM learning_paths p JOIN path_steps s ON s.path_id = p.id JOIN lessons x ON x.id = s.lesson_id
       WHERE p.language_id = l.id AND p.status = 'published' AND x.status = 'published') AS ready
     FROM programming_languages l ORDER BY l.id`);
  return rows.map((row) => ({ ...row, ready: Boolean(row.ready) }));
}

async function setPath(userId, pathId, connection = db) {
  await connection.query('UPDATE learner_profiles SET path_id = ? WHERE user_id = ?', [pathId, userId]);
  await connection.query('INSERT IGNORE INTO enrollments (user_id, path_id) VALUES (?, ?)', [userId, pathId]);
}

// Adds XP only when this reason was not paid before. Returns the XP that was added.
async function addXp(connection, userId, amount, sourceType, sourceId) {
  const [result] = await connection.query(
    `INSERT INTO xp_log (user_id, amount, source_type, source_id)
     SELECT ?, ?, ?, ? FROM DUAL WHERE NOT EXISTS
       (SELECT 1 FROM xp_log WHERE user_id = ? AND source_type = ? AND source_id = ?)`,
    [userId, amount, sourceType, sourceId, userId, sourceType, sourceId]
  );
  return result.affectedRows ? amount : 0;
}

// Marks today as a study day
async function touchStreak(connection, userId) {
  const today = dayKey();
  const yesterday = dayKey(daysFromNow(-1));
  const next = 'IF(last_activity_date = ?, current_streak, IF(last_activity_date = ?, current_streak + 1, 1))';
  await connection.query(
    `INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_activity_date) VALUES (?, 1, 1, ?)
     ON DUPLICATE KEY UPDATE
       longest_streak = GREATEST(longest_streak, ${next}),
       current_streak = ${next},
       last_activity_date = ?`,
    [userId, today, today, yesterday, today, yesterday, today]
  );
}

// Numbers behind the achievements. Solved lesson tasks count as solved challenges too.
async function findTotals(connection, userId, languageId) {
  const solved = `SELECT COUNT(DISTINCT s.challenge_id) FROM submissions s JOIN challenges c ON c.id = s.challenge_id
                  WHERE s.user_id = ? AND s.passed`;
  const [[totals]] = await connection.query(
    `SELECT
       (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ? AND completed_at IS NOT NULL) AS lessons,
       (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ? AND task_done_at IS NOT NULL) AS tasks,
       (SELECT COALESCE(MAX(best_grade), 0) FROM lesson_progress WHERE user_id = ?) AS bestGrade,
       (SELECT COALESCE(MAX(longest_streak), 0) FROM user_streaks WHERE user_id = ?) AS longestStreak,
       (SELECT COUNT(*) FROM certificates WHERE user_id = ?) AS certificates,
       (${solved}) AS playground,
       (${solved} AND c.kind = 'boss_fight') AS bosses,
       (${solved} AND c.kind = 'practice' AND c.status = 'published' AND c.language_id = ?) AS practice,
       (SELECT COUNT(*) FROM challenges WHERE kind = 'practice' AND status = 'published' AND language_id = ?) AS practiceTotal`,
    [userId, userId, userId, userId, userId, userId, userId, userId, languageId, languageId]
  );
  return Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, Number(value)]));
}

// Returns the achievements earned just now: [{ title, description, icon }]
async function awardAchievements(connection, userId, languageId) {
  const t = await findTotals(connection, userId, languageId);
  const reached = {
    first_steps: t.lessons >= 1,
    streak_7: t.longestStreak >= 7,
    streak_30: t.longestStreak >= 30,
    quiz_ace: t.bestGrade >= 90,
    bug_squasher: t.playground + t.tasks >= 10,
    boss_slayer: t.bosses >= 1,
    practice_master: t.practiceTotal > 0 && t.practice >= t.practiceTotal,
    summit: t.certificates >= 1,
  };
  const codes = Object.keys(reached).filter((code) => reached[code]);
  if (!codes.length) return [];

  const [fresh] = await connection.query(
    `SELECT a.id, a.title, a.description, a.icon FROM achievements a
     WHERE a.code IN (?) AND NOT EXISTS
       (SELECT 1 FROM user_achievements ua WHERE ua.user_id = ? AND ua.achievement_id = a.id)`,
    [codes, userId]
  );
  if (fresh.length) {
    await connection.query('INSERT IGNORE INTO user_achievements (user_id, achievement_id) VALUES ?', [
      fresh.map((a) => [userId, a.id]),
    ]);
  }
  return fresh.map(({ id, ...achievement }) => achievement);
}

module.exports = { withUserLock, findLearner, findPath, findLanguages, setPath, addXp, touchStreak, findTotals, awardAchievements };
