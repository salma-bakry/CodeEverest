const db = require('../db');

// Every published challenge with what this user did. Hidden tests are sent without the
// expected output: the browser runs them, and the server compares the results.
async function findAll(userId) {
  const [[challenges], [tests], [hints], [latest]] = await Promise.all([
    db.query(
      `SELECT c.id, l.name AS language, c.title, c.instructions, c.difficulty, c.kind, c.starter_code AS starterCode,
              c.example_input AS exampleInput, c.example_output AS exampleOutput, c.xp_reward AS xp,
              EXISTS (SELECT 1 FROM submissions s WHERE s.challenge_id = c.id AND s.user_id = ? AND s.passed) AS solved,
              COALESCE((SELECT MIN(p.position) FROM path_steps p WHERE p.challenge_id = c.id), 999) AS position
       FROM challenges c JOIN programming_languages l ON l.id = c.language_id
       WHERE c.status = 'published' ORDER BY position, c.id`,
      [userId]
    ),
    db.query(
      `SELECT t.id, t.challenge_id AS challengeId, t.input_text AS input, t.is_hidden AS hidden,
              IF(t.is_hidden, NULL, t.expected_output) AS expected
       FROM test_cases t JOIN challenges c ON c.id = t.challenge_id
       WHERE c.status = 'published' ORDER BY t.is_hidden, t.id`
    ),
    db.query(
      `SELECT h.challenge_id AS challengeId, h.hint_text AS text FROM challenge_hints h
       JOIN challenges c ON c.id = h.challenge_id WHERE c.status = 'published' ORDER BY h.position`
    ),
    db.query(
      `SELECT s.challenge_id AS challengeId, s.code FROM submissions s
       WHERE s.user_id = ? ORDER BY s.created_at DESC, s.id DESC LIMIT 200`,
      [userId]
    ),
  ]);
  const of = (rows, id) => rows.filter((row) => row.challengeId === id);
  return challenges.map(({ position, ...c }) => ({
    ...c,
    solved: Boolean(c.solved),
    tests: of(tests, c.id).map((t) => ({ id: t.id, input: t.input, hidden: Boolean(t.hidden), expected: t.expected })),
    hints: of(hints, c.id).map((h) => h.text),
    lastCode: of(latest, c.id)[0]?.code ?? null,
  }));
}

async function findPublished(id) {
  const [[rows], [tests]] = await Promise.all([
    db.query(
      `SELECT id, language_id AS languageId, title, kind, xp_reward AS xp
       FROM challenges WHERE id = ? AND status = 'published'`,
      [id]
    ),
    db.query('SELECT id, expected_output AS expected FROM test_cases WHERE challenge_id = ? ORDER BY is_hidden, id', [id]),
  ]);
  return rows[0] ? { ...rows[0], tests } : null;
}

async function saveSubmission(connection, { userId, challenge, code, passedTests, passed }) {
  await connection.query(
    `INSERT INTO submissions (user_id, challenge_id, language_id, code, passed_tests, total_tests, passed)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, challenge.id, challenge.languageId, code, passedTests, challenge.tests.length, passed]
  );
}

module.exports = { findAll, findPublished, saveSubmission };
