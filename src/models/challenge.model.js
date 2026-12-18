const db = require('../db');

async function listPublished() {
  const [rows] = await db.query(
    `SELECT c.id, c.title, c.difficulty, c.kind, c.xp_reward AS xpReward, l.name AS language
     FROM challenges c
     JOIN programming_languages l ON l.id = c.language_id
     WHERE c.status = 'published'
     ORDER BY c.id`
  );
  return rows;
}

async function findPublishedById(id) {
  const [rows] = await db.query(
    `SELECT c.id, c.title, c.instructions, c.difficulty, c.kind, c.xp_reward AS xpReward,
            c.starter_code AS starterCode, c.example_input AS exampleInput,
            c.example_output AS exampleOutput, c.language_id AS languageId, l.name AS language
     FROM challenges c
     JOIN programming_languages l ON l.id = c.language_id
     WHERE c.id = ? AND c.status = 'published'`,
    [id]
  );
  return rows[0] || null;
}

async function getTestCases(challengeId) {
  const [rows] = await db.query(
    'SELECT id, input_text, expected_output, is_hidden FROM test_cases WHERE challenge_id = ? ORDER BY id',
    [challengeId]
  );
  return rows.map((row) => ({ ...row, is_hidden: Boolean(row.is_hidden) }));
}

module.exports = { listPublished, findPublishedById, getTestCases };