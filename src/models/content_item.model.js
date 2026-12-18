// Reading and saving one lesson, quiz, challenge or learning path in the editor
const db = require('../db');
const { CHALLENGE_KINDS, CONTENT_TYPES } = require('../services/content_workflow.service');
const { notDeleted } = require('./content.model');
const { parseTaskCheck, showTaskCheck } = require('../validators/content.validator');

/* ---------- Reading ---------- */

async function findPath(id) {
  const [[rows], [steps], [units]] = await Promise.all([
    db.query(
      `SELECT p.id, p.title, p.summary, p.difficulty, p.status, l.name AS language
       FROM learning_paths p JOIN programming_languages l ON l.id = p.language_id WHERE p.id = ? AND ${notDeleted('path', 'p.id')}`, [id]),
    db.query(
      `SELECT CASE WHEN s.lesson_id IS NOT NULL THEN 'lesson' WHEN s.quiz_id IS NOT NULL THEN 'quiz'
                   WHEN c.kind = 'boss_fight' THEN 'boss_fight' ELSE 'challenge' END AS type,
              COALESCE(s.lesson_id, s.quiz_id, s.challenge_id) AS id, s.is_milestone AS milestone,
              COALESCE(l.title, q.title, c.title) AS title,
              COALESCE(CAST(l.status AS CHAR), CAST(q.status AS CHAR), CAST(c.status AS CHAR)) AS status,
              COALESCE(CAST(l.difficulty AS CHAR), CAST(q.difficulty AS CHAR), CAST(c.difficulty AS CHAR)) AS difficulty
       FROM path_steps s LEFT JOIN lessons l ON l.id = s.lesson_id LEFT JOIN quizzes q ON q.id = s.quiz_id
       LEFT JOIN challenges c ON c.id = s.challenge_id
       WHERE s.path_id = ? ORDER BY s.position, s.id`, [id]),
    db.query('SELECT title FROM units WHERE path_id = ? ORDER BY position', [id]),
  ]);
  if (!rows[0]) return null;
  return {
    ...rows[0],
    steps: steps.map((step) => ({ ...step, milestone: Boolean(step.milestone) })),
    units: units.map((unit) => unit.title),
  };
}

// What can be a step of this path: its own lessons, their quizzes, and challenges in its language
async function findStepChoices(pathId) {
  const [rows] = await db.query(
    `SELECT 'lesson' AS type, id, title, CAST(status AS CHAR) AS status, CAST(difficulty AS CHAR) AS difficulty
     FROM lessons WHERE path_id = ? AND ${notDeleted('lesson', 'lessons.id')}
     UNION ALL
     SELECT 'quiz', q.id, q.title, CAST(q.status AS CHAR), CAST(q.difficulty AS CHAR)
     FROM quizzes q JOIN lessons l ON l.id = q.lesson_id WHERE l.path_id = ? AND ${notDeleted('quiz', 'q.id')}
     UNION ALL
     SELECT IF(c.kind = 'boss_fight', 'boss_fight', 'challenge'), c.id, c.title, CAST(c.status AS CHAR), CAST(c.difficulty AS CHAR)
     FROM challenges c JOIN learning_paths p ON p.language_id = c.language_id WHERE p.id = ? AND ${notDeleted('challenge', 'c.id')}`,
    [pathId, pathId, pathId]
  );
  return rows;
}

async function findLesson(id) {
  const [[row]] = await db.query(
    `SELECT l.id, l.title, l.summary, l.difficulty, l.status, l.path_id AS pathId, u.title AS unit, l.explanation, l.details,
            l.example_code AS exampleCode, l.task_text AS task, l.task_checks AS taskChecks, l.minutes
     FROM lessons l LEFT JOIN units u ON u.id = l.unit_id WHERE l.id = ? AND ${notDeleted('lesson', 'l.id')}`, [id]);
  return row ? { ...row, taskChecks: JSON.parse(row.taskChecks || '[]').map(showTaskCheck).join('\n') } : null;
}

async function findQuiz(id) {
  const [[rows], [options]] = await Promise.all([
    db.query(
      `SELECT q.id, q.title, q.summary, q.difficulty, q.status, q.lesson_id AS lessonId, l.title AS lessonTitle
       FROM quizzes q LEFT JOIN lessons l ON l.id = q.lesson_id WHERE q.id = ? AND ${notDeleted('quiz', 'q.id')}`, [id]),
    db.query(
      `SELECT q.id, q.topic, q.difficulty, q.question_text AS text, q.explanation, o.option_text AS optionText, o.is_correct AS isCorrect
       FROM questions q LEFT JOIN question_options o ON o.question_id = q.id
       WHERE q.quiz_id = ? ORDER BY q.position, q.id, o.position`, [id]),
  ]);
  if (!rows[0]) return null;
  const questions = new Map();
  options.forEach(({ optionText, isCorrect, ...question }) => {
    if (!questions.has(question.id)) questions.set(question.id, { ...question, options: [], correct: -1 });
    const entry = questions.get(question.id);
    if (optionText === null) return;
    if (isCorrect) entry.correct = entry.options.length;
    entry.options.push(optionText);
  });
  return { ...rows[0], questions: [...questions.values()] };
}

async function findChallenge(id, type) {
  const [[rows], [tests], [hints]] = await Promise.all([
    db.query(
      `SELECT c.id, c.title, c.instructions, c.difficulty, c.status, l.name AS language, c.starter_code AS starterCode,
              c.example_input AS exampleInput, c.example_output AS exampleOutput, c.xp_reward AS xp
       FROM challenges c JOIN programming_languages l ON l.id = c.language_id WHERE c.id = ? AND c.kind = ? AND ${notDeleted('challenge', 'c.id')}`,
      [id, CHALLENGE_KINDS[type]]),
    db.query(
      `SELECT input_text AS input, expected_output AS expected, is_hidden AS hidden
       FROM test_cases WHERE challenge_id = ? ORDER BY id`, [id]),
    db.query('SELECT hint_text AS text FROM challenge_hints WHERE challenge_id = ? ORDER BY position', [id]),
  ]);
  if (!rows[0]) return null;
  return {
    ...rows[0],
    tests: tests.map((test) => ({ ...test, hidden: Boolean(test.hidden) })),
    hints: hints.map((hint) => hint.text),
  };
}

const FINDERS = { path: findPath, lesson: findLesson, quiz: findQuiz, challenge: findChallenge, boss_fight: findChallenge };
const find = (type, id) => FINDERS[type](id, type);

// The choices in the editor's lists
async function findOptions() {
  const [[languages], [paths], [units], [lessons]] = await Promise.all([
    db.query('SELECT name FROM programming_languages ORDER BY id'),
    db.query(`SELECT p.id, p.title FROM learning_paths p WHERE ${notDeleted('path', 'p.id')} ORDER BY p.title`),
    db.query('SELECT path_id AS pathId, title FROM units ORDER BY position'),
    db.query(
      `SELECT l.id, l.title, p.title AS path, q.id AS quizId FROM lessons l
       LEFT JOIN learning_paths p ON p.id = l.path_id LEFT JOIN quizzes q ON q.lesson_id = l.id
       WHERE ${notDeleted('lesson', 'l.id')} ORDER BY p.title, l.title`),
  ]);
  return {
    languages: languages.map((row) => row.name),
    paths: paths.map((path) => ({ ...path, units: units.filter((u) => u.pathId === path.id).map((u) => u.title) })),
    lessons,
  };
}

/* ---------- Saving ---------- */

// A problem with the input that only the database can see, for example an unknown path
const inputError = (errors) => Object.assign(new Error('Invalid content'), { inputErrors: errors });

async function languageIdOf(connection, name) {
  const [[row]] = await connection.query('SELECT id FROM programming_languages WHERE name = ?', [name]);
  if (!row) throw inputError({ language: 'Choose a language.' });
  return row.id;
}

async function unitIdOf(connection, pathId, title) {
  // Locks the path, so two people cannot add the same unit at the same time
  const [[path]] = await connection.query('SELECT id FROM learning_paths WHERE id = ? FOR UPDATE', [pathId]);
  if (!path) throw inputError({ pathId: 'Choose a learning path.' });
  const [units] = await connection.query('SELECT id, title, position FROM units WHERE path_id = ?', [pathId]);
  const same = units.find((unit) => unit.title.toLowerCase() === title.toLowerCase());
  if (same) return same.id;
  const position = Math.max(-1, ...units.map((unit) => unit.position)) + 1;
  const [{ insertId }] = await connection.query('INSERT INTO units SET ?', { path_id: pathId, title, position });
  return insertId;
}

// Adds the row, or changes it when there is an id. Returns the id.
async function saveRow(connection, table, id, row, authorId) {
  if (id) {
    await connection.query(`UPDATE ${table} SET ? WHERE id = ?`, [row, id]);
    return id;
  }
  const author = authorId ? { author_id: authorId } : {};
  const [{ insertId }] = await connection.query(`INSERT INTO ${table} SET ?`, { ...row, ...author });
  return insertId;
}

async function savePath(connection, id, input, authorId) {
  const languageId = await languageIdOf(connection, input.language);
  if (id) {
    const [[used]] = await connection.query(
      `SELECT p.language_id AS languageId, EXISTS (SELECT 1 FROM path_steps s WHERE s.path_id = p.id) AS hasSteps
       FROM learning_paths p WHERE p.id = ?`, [id]);
    if (used.hasSteps && used.languageId !== languageId) {
      throw inputError({ language: 'The language cannot change while the path has steps.' });
    }
  }
  return saveRow(connection, 'learning_paths', id,
    { title: input.title, summary: input.summary, difficulty: input.difficulty, language_id: languageId }, authorId);
}

async function saveLesson(connection, id, input, authorId) {
  const unitId = input.pathId ? await unitIdOf(connection, input.pathId, input.unit) : null;
  const [[before]] = id ? await connection.query('SELECT path_id AS pathId FROM lessons WHERE id = ?', [id]) : [[null]];
  const lessonId = await saveRow(connection, 'lessons', id, {
    path_id: input.pathId,
    unit_id: unitId,
    title: input.title,
    summary: input.summary,
    difficulty: input.difficulty,
    explanation: input.explanation,
    details: input.details,
    example_code: input.exampleCode,
    task_text: input.task,
    task_checks: JSON.stringify(input.taskChecks.map(parseTaskCheck)),
    minutes: input.minutes,
  }, authorId);
  if (before && before.pathId === input.pathId) return lessonId;

  // New, or moved: it leaves the old path with its quiz, and becomes the last step of the new one
  await connection.query('UPDATE quizzes SET path_id = ? WHERE lesson_id = ?', [input.pathId, lessonId]);
  await connection.query(
    'DELETE FROM path_steps WHERE lesson_id = ? OR quiz_id IN (SELECT id FROM quizzes WHERE lesson_id = ?)', [lessonId, lessonId]);
  if (input.pathId) {
    const [[{ position }]] = await connection.query(
      'SELECT COALESCE(MAX(position), -1) + 1 AS position FROM path_steps WHERE path_id = ?', [input.pathId]);
    await connection.query('INSERT INTO path_steps SET ?', { path_id: input.pathId, position, lesson_id: lessonId });
  }
  return lessonId;
}

// Questions that stay keep their id, because the results of students point at them
async function saveQuestions(connection, quizId, questions) {
  const [existing] = await connection.query('SELECT id FROM questions WHERE quiz_id = ?', [quizId]);
  const unused = new Set(existing.map((row) => row.id));
  const rows = questions.map((q, position) => [
    unused.delete(q.id) ? q.id : null, quizId, q.topic || null, q.difficulty, q.text, q.explanation || null, position]);
  if (unused.size) await connection.query('DELETE FROM questions WHERE id IN (?)', [[...unused]]);
  if (!rows.length) return;

  const kept = rows.filter(([id]) => id);
  const added = rows.filter(([id]) => !id).map(([, ...row]) => row);
  if (kept.length) {
    await connection.query(
      `INSERT INTO questions (id, quiz_id, topic, difficulty, question_text, explanation, position) VALUES ?
       ON DUPLICATE KEY UPDATE topic = VALUES(topic), difficulty = VALUES(difficulty),
         question_text = VALUES(question_text), explanation = VALUES(explanation), position = VALUES(position)`, [kept]);
  }
  if (added.length) {
    await connection.query(
      'INSERT INTO questions (quiz_id, topic, difficulty, question_text, explanation, position) VALUES ?', [added]);
  }

  const [saved] = await connection.query('SELECT id, position FROM questions WHERE quiz_id = ?', [quizId]);
  const idAt = new Map(saved.map((row) => [row.position, row.id]));
  await connection.query(
    `INSERT INTO question_options (question_id, position, option_text, is_correct) VALUES ?
     ON DUPLICATE KEY UPDATE option_text = VALUES(option_text), is_correct = VALUES(is_correct)`,
    [questions.flatMap((q, i) => q.options.map((text, n) => [idAt.get(i), n, text, n === q.correct]))]);
  await connection.query(
    `DELETE FROM question_options WHERE ${questions.map(() => '(question_id = ? AND position >= ?)').join(' OR ')}`,
    questions.flatMap((q, i) => [idAt.get(i), q.options.length]));
}

async function saveQuiz(connection, id, input, authorId) {
  const [[lesson]] = await connection.query(
    `SELECT l.path_id AS pathId, q.id AS quizId FROM lessons l LEFT JOIN quizzes q ON q.lesson_id = l.id WHERE l.id = ?`,
    [input.lessonId]);
  if (!lesson) throw inputError({ lessonId: 'Choose the lesson this quiz belongs to.' });
  if (lesson.quizId && lesson.quizId !== id) throw inputError({ lessonId: 'This lesson already has a quiz.' });

  const quizId = await saveRow(connection, 'quizzes', id, {
    lesson_id: input.lessonId, path_id: lesson.pathId, title: input.title, summary: input.summary, difficulty: input.difficulty,
  }, authorId);
  await connection.query('DELETE FROM path_steps WHERE quiz_id = ? AND NOT (path_id <=> ?)', [quizId, lesson.pathId]);
  await saveQuestions(connection, quizId, input.questions);
  return quizId;
}

async function saveChallenge(connection, id, input, authorId, type) {
  const languageId = await languageIdOf(connection, input.language);
  if (id) {
    const [[used]] = await connection.query(
      `SELECT c.language_id AS languageId, EXISTS (SELECT 1 FROM path_steps s WHERE s.challenge_id = c.id) AS inPath
       FROM challenges c WHERE c.id = ?`, [id]);
    if (used.inPath && used.languageId !== languageId) {
      throw inputError({ language: 'The language cannot change while this is in a learning path.' });
    }
  }
  // The challenges table has no author column
  const challengeId = await saveRow(connection, 'challenges', id, {
    language_id: languageId,
    title: input.title,
    instructions: input.instructions,
    difficulty: input.difficulty,
    kind: CHALLENGE_KINDS[type],
    starter_code: input.starterCode,
    example_input: input.exampleInput,
    example_output: input.exampleOutput,
    xp_reward: input.xp,
  });
  await connection.query('DELETE FROM test_cases WHERE challenge_id = ?', [challengeId]);
  if (input.tests.length) {
    await connection.query('INSERT INTO test_cases (challenge_id, input_text, expected_output, is_hidden) VALUES ?',
      [input.tests.map((test) => [challengeId, test.input, test.expected, test.hidden])]);
  }
  await connection.query('DELETE FROM challenge_hints WHERE challenge_id = ?', [challengeId]);
  if (input.hints.length) {
    await connection.query('INSERT INTO challenge_hints (challenge_id, position, hint_text) VALUES ?',
      [input.hints.map((text, i) => [challengeId, i + 1, text])]);
  }
  return challengeId;
}

const SAVERS = { path: savePath, lesson: saveLesson, quiz: saveQuiz, challenge: saveChallenge, boss_fight: saveChallenge };

// Runs `work` in a transaction that first locks the content.
// Returns null when its status changed after it was checked (someone submitted or published it).
async function withLockedItem({ type, id, status }, work) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    if (id) {
      const [[row]] = await connection.query(`SELECT status FROM ${CONTENT_TYPES[type]} WHERE id = ? FOR UPDATE`, [id]);
      if (row?.status !== status) {
        await connection.rollback();
        return null;
      }
    }
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// id = null adds new content as a draft. Returns the id, or null (see withLockedItem).
function save({ type, id = null, status, input, authorId }) {
  return withLockedItem({ type, id, status }, (connection) => SAVERS[type](connection, id, input, authorId, type));
}

// Saves new values inside a transaction that has already locked the content
const applyInput = (connection, type, id, input) => SAVERS[type](connection, id, input, undefined, type);

async function applySteps(connection, pathId, steps) {
  await connection.query('DELETE FROM path_steps WHERE path_id = ?', [pathId]);
  if (!steps.length) return;
  const idIf = (step, ...types) => (types.includes(step.type) ? step.id : null);
  await connection.query(
    'INSERT INTO path_steps (path_id, position, lesson_id, quiz_id, challenge_id, is_milestone) VALUES ?',
    [steps.map((step, position) => [
      pathId, position, idIf(step, 'lesson'), idIf(step, 'quiz'), idIf(step, 'challenge', 'boss_fight'), step.milestone === true])]);
}

function saveSteps({ pathId, status, steps }) {
  return withLockedItem({ type: 'path', id: pathId, status }, async (connection) => {
    await applySteps(connection, pathId, steps);
    return true;
  });
}

// Tries to save and then undoes it, so the author sees every problem before an administrator does
async function trySaving({ type, id, status, input }) {
  const worked = new Error('Undo the test');
  try {
    return await withLockedItem({ type, id, status }, async (connection) => {
      await applyInput(connection, type, id, input);
      throw worked;
    });
  } catch (error) {
    if (error !== worked) throw error;
    return true;
  }
}

/* ---------- Deleting ---------- */

const ANSWERED = 'SELECT 1 FROM quiz_attempt_questions x JOIN questions n ON n.id = x.question_id JOIN quizzes z ON z.id = n.quiz_id';
const SUBMITTED = ['SELECT 1 FROM submissions WHERE challenge_id = ? LIMIT 1'];
// Finds out whether students have results for this content
const RESULTS = {
  path: ['SELECT 1 FROM enrollments WHERE path_id = ? LIMIT 1', 'SELECT 1 FROM learner_profiles WHERE path_id = ? LIMIT 1',
    'SELECT 1 FROM certificates WHERE path_id = ? LIMIT 1'],
  lesson: [`SELECT 1 FROM lesson_progress WHERE lesson_id = ?
            AND (best_grade IS NOT NULL OR completed_at IS NOT NULL OR task_done_at IS NOT NULL) LIMIT 1`,
    `${ANSWERED} WHERE z.lesson_id = ? LIMIT 1`],
  quiz: [`${ANSWERED} WHERE z.id = ? LIMIT 1`],
  challenge: SUBMITTED,
  boss_fight: SUBMITTED,
};

async function hasResults(connection, type, id) {
  for (const sql of RESULTS[type]) {
    const [rows] = await connection.query(sql, [id]);
    if (rows.length) return true;
  }
  return false;
}

// Content that students have results for: off the site and out of every path, but the results stay
async function hide(connection, type, id) {
  await connection.query(`UPDATE ${CONTENT_TYPES[type]} SET status = 'draft' WHERE id = ?`, [id]);
  if (type === 'lesson') {
    await connection.query(
      'DELETE FROM path_steps WHERE lesson_id = ? OR quiz_id IN (SELECT id FROM quizzes WHERE lesson_id = ?)', [id, id]);
    await connection.query(
      `INSERT INTO content_changes (content_type, content_id, title, action, state)
       SELECT 'quiz', id, title, 'delete', 'approved' FROM quizzes WHERE lesson_id = ?`, [id]);
    await connection.query("UPDATE quizzes SET status = 'draft' WHERE lesson_id = ?", [id]);
  }
  if (type === 'quiz') {
    await connection.query('DELETE FROM path_steps WHERE quiz_id = ?', [id]);
    await connection.query('UPDATE quizzes SET lesson_id = NULL WHERE id = ?', [id]); // the lesson can get a new quiz
  }
  if (type === 'challenge' || type === 'boss_fight') await connection.query('DELETE FROM path_steps WHERE challenge_id = ?', [id]);
}

// Returns true when the content is only hidden. Then an approved 'delete' in content_changes must say so.
async function applyDelete(connection, type, id) {
  if (type === 'lesson') { // its quiz goes with it, and so do open requests for that quiz
    await connection.query(
      `DELETE FROM content_changes WHERE content_type = 'quiz' AND state <> 'approved'
       AND content_id IN (SELECT id FROM quizzes WHERE lesson_id = ?)`, [id]);
  }
  const keep = await hasResults(connection, type, id);
  if (keep) await hide(connection, type, id);
  else await connection.query(`DELETE FROM ${CONTENT_TYPES[type]} WHERE id = ?`, [id]);
  return keep;
}

// Deletes at once. Returns null when the status changed meanwhile.
function remove({ type, item, userId }) {
  return withLockedItem({ type, id: item.id, status: item.status }, async (connection) => {
    await connection.query(
      `DELETE FROM content_changes WHERE content_type = ? AND content_id = ? AND state = 'sent_back'`, [type, item.id]);
    if (await applyDelete(connection, type, item.id)) {
      await connection.query('INSERT INTO content_changes SET ?, decided_at = CURRENT_TIMESTAMP', {
        content_type: type, content_id: item.id, title: item.title, action: 'delete', state: 'approved', decided_by: userId,
      });
    }
    return true;
  });
}

module.exports = {
  find, findStepChoices, findOptions, save, saveSteps, trySaving, remove,
  withLockedItem, applyInput, applySteps, applyDelete,
};
