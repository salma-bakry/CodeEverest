// Puts the course content from database/content/*.json into the database.
// Run with: npm run db:content
// Safe to repeat: it only adds what is missing. A path that is already there is skipped
// completely, so changes made later in the content editor are never overwritten.
const fs = require('fs');
const path = require('path');
const db = require('../src/db');

const readJson = (name) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'database', 'content', name), 'utf8'));

let connection;
const query = async (sql, values) => (await connection.query(sql, values))[0];
const insert = async (table, row) => (await query(`INSERT INTO ${table} SET ?`, row)).insertId;

async function idOf(table, column, value) {
  const [row] = await query(`SELECT id FROM ${table} WHERE ${column} = ?`, [value]);
  if (!row) throw new Error(`${value} is missing in ${table}. Run npm run db:seed first.`);
  return row.id;
}

// Adds questions with their options. `owner` is { quiz_id } or {} for placement questions.
async function addQuestions(questions, owner) {
  for (const [position, question] of questions.entries()) {
    const questionId = await insert('questions', {
      ...owner,
      language_id: question.language ? await idOf('programming_languages', 'name', question.language) : null,
      topic: question.topic ?? null,
      difficulty: question.difficulty ?? 0,
      question_text: question.text,
      explanation: question.explanation ?? null,
      position,
    });
    await query('INSERT INTO question_options (question_id, option_text, is_correct, position) VALUES ?', [
      question.options.map((text, i) => [questionId, text, i === question.correct, i]),
    ]);
  }
}

const addHints = (challengeId, hints) =>
  query('INSERT IGNORE INTO challenge_hints (challenge_id, position, hint_text) VALUES ?', [
    hints.map((text, i) => [challengeId, i + 1, text]),
  ]);

// Goals, achievements, permissions, placement questions and hints for existing challenges
async function importBase(base) {
  await query('INSERT IGNORE INTO goals (label) VALUES ?', [base.goals.map((label) => [label])]);
  await query('INSERT IGNORE INTO achievements (code, title, description, icon, position) VALUES ?', [
    base.achievements.map((a, i) => [a.code, a.title, a.description, a.icon, i]),
  ]);
  await query('INSERT IGNORE INTO permissions (perm_key, label, locked_for_admin) VALUES ?', [
    base.permissions.map((p) => [p.key, p.label, p.lockedForAdmin]),
  ]);

  // The starting permissions are only set once, so later changes by an administrator stay
  const [{ total }] = await query('SELECT COUNT(*) AS total FROM role_permissions');
  if (!total) {
    const admin = await idOf('roles', 'name', 'administrator');
    const author = await idOf('roles', 'name', 'content_author');
    for (const permission of base.permissions) {
      const permissionId = await idOf('permissions', 'perm_key', permission.key);
      const roles = permission.author ? [admin, author] : [admin];
      await query('INSERT INTO role_permissions (role_id, permission_id) VALUES ?', [
        roles.map((roleId) => [roleId, permissionId]),
      ]);
    }
  }

  const [{ placement }] = await query('SELECT COUNT(*) AS placement FROM questions WHERE quiz_id IS NULL');
  if (!placement) await addQuestions(base.placement, {});

  for (const item of base.hints) {
    const [challenge] = await query(
      `SELECT c.id FROM challenges c JOIN programming_languages l ON l.id = c.language_id
       WHERE l.name = ? AND c.title = ?`, [item.language, item.challenge]);
    if (challenge) await addHints(challenge.id, item.hints);
  }
}

async function importPath(course) {
  const languageId = await idOf('programming_languages', 'name', course.language);
  const [existing] = await query('SELECT id FROM learning_paths WHERE language_id = ? AND title = ?', [languageId, course.path.title]);
  if (existing) return false;

  const pathId = await insert('learning_paths', { language_id: languageId, ...course.path, status: 'published' });
  const ids = { lesson: {}, quiz: {}, challenge: {} };

  for (const [unitPosition, unit] of course.units.entries()) {
    const unitId = await insert('units', { path_id: pathId, title: unit.title, position: unitPosition });
    for (const lesson of unit.lessons) {
      const lessonId = await insert('lessons', {
        path_id: pathId,
        unit_id: unitId,
        title: lesson.title,
        summary: lesson.summary,
        explanation: lesson.explanation,
        details: lesson.details.join('\n\n'),
        example_code: lesson.exampleCode,
        task_text: lesson.task,
        task_checks: JSON.stringify(lesson.taskChecks),
        minutes: lesson.minutes,
        status: 'published',
      });
      const quizId = await insert('quizzes', {
        lesson_id: lessonId, path_id: pathId, title: `Quiz: ${lesson.title}`, summary: lesson.summary, status: 'published',
      });
      await addQuestions(lesson.questions, { quiz_id: quizId });
      ids.lesson[lesson.title] = lessonId;
      ids.quiz[lesson.title] = quizId;
    }
  }

  for (const challenge of course.challenges) {
    const challengeId = await insert('challenges', {
      language_id: languageId,
      title: challenge.title,
      instructions: challenge.instructions,
      difficulty: challenge.difficulty,
      kind: challenge.kind,
      starter_code: challenge.starterCode,
      example_input: challenge.exampleInput,
      example_output: challenge.exampleOutput,
      xp_reward: challenge.xp,
      status: 'published',
    });
    await query('INSERT INTO test_cases (challenge_id, input_text, expected_output, is_hidden) VALUES ?', [
      challenge.tests.map((test) => [challengeId, test.input, test.expected, test.hidden]),
    ]);
    await addHints(challengeId, challenge.hints);
    ids.challenge[challenge.title] = challengeId;
  }

  const rows = course.steps.map((step, position) => {
    const type = ['lesson', 'quiz', 'challenge'].find((key) => step[key]);
    const id = ids[type][step[type]];
    if (!id) throw new Error(`Unknown ${type} in steps: ${step[type]}`);
    const column = (name) => (name === type ? id : null);
    return [pathId, position, column('lesson'), column('quiz'), column('challenge'), step.milestone];
  });
  await query('INSERT INTO path_steps (path_id, position, lesson_id, quiz_id, challenge_id, is_milestone) VALUES ?', [rows]);
  return true;
}

async function main() {
  connection = await db.getConnection();
  // Everything or nothing: a problem halfway leaves the database as it was
  await connection.beginTransaction();
  try {
    await importBase(readJson('base.json'));
    const added = await importPath(readJson('python.json'));
    await connection.commit();
    console.log(added ? 'Content imported.' : 'The path is already in the database. Only missing lists were added.');
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

main()
  .catch((error) => { console.error('Import failed:', error.message); process.exitCode = 1; })
  .finally(() => db.end());
