const db = require('../db');

// Every published question of the path, with its distance (in lessons) to this lesson.
// Questions from other lessons are labelled "Review · <lesson>".
async function findPathQuestions(lesson) {
  const [rows] = await db.query(
    `SELECT q.id, q.topic, q.difficulty, l.id AS lessonId, l.title AS lessonTitle, COALESCE(s.position, 0) AS position
     FROM questions q
     JOIN quizzes z ON z.id = q.quiz_id AND z.status = 'published'
     JOIN lessons l ON l.id = z.lesson_id AND l.status = 'published'
     LEFT JOIN path_steps s ON s.lesson_id = l.id AND s.path_id = l.path_id
     WHERE l.id = ? OR l.path_id = ?`,
    [lesson.id, lesson.pathId]
  );
  const positions = [...new Set(rows.map((r) => r.position))].sort((a, b) => a - b);
  const here = positions.indexOf(rows.find((r) => r.lessonId === lesson.id)?.position);
  return rows.map((r) => {
    const own = r.lessonId === lesson.id;
    return {
      id: r.id,
      difficulty: r.difficulty,
      label: own ? r.topic || lesson.title : `Review · ${r.lessonTitle}`,
      distance: own ? 0 : Math.max(1, Math.abs(positions.indexOf(r.position) - here)),
    };
  });
}

// Question texts with their options. is_correct is left out, so answers never reach the browser early.
async function findTexts(questionIds) {
  const [rows] = await db.query(
    `SELECT q.id, q.difficulty, q.question_text AS text, o.id AS optionId, o.option_text AS optionText
     FROM questions q JOIN question_options o ON o.question_id = q.id WHERE q.id IN (?) ORDER BY o.position`,
    [questionIds]
  );
  const questions = new Map();
  rows.forEach((r) => {
    if (!questions.has(r.id)) questions.set(r.id, { id: r.id, difficulty: r.difficulty, text: r.text, options: [] });
    questions.get(r.id).options.push({ id: r.optionId, text: r.optionText });
  });
  return questions;
}

async function createAttempt({ userId, quizId, difficulty, isPractice, questionIds }) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [{ insertId }] = await connection.query(
      'INSERT INTO quiz_attempts (user_id, quiz_id, difficulty, question_count, is_practice) VALUES (?, ?, ?, ?, ?)',
      [userId, quizId, difficulty, questionIds.length, isPractice]
    );
    await connection.query('INSERT INTO quiz_attempt_questions (attempt_id, question_id, position) VALUES ?', [
      questionIds.map((id, i) => [insertId, id, i]),
    ]);
    await connection.commit();
    return insertId;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// Null when the attempt does not exist or belongs to someone else
async function findAttempt(attemptId, userId, connection = db) {
  const [rows] = await connection.query(
    `SELECT a.id, a.difficulty, a.is_practice AS isPractice, a.finished_at AS finishedAt, a.xp_earned AS xpEarned,
            z.lesson_id AS lessonId,
            (SELECT COUNT(*) FROM quiz_attempt_questions x WHERE x.attempt_id = a.id) AS total,
            (SELECT COUNT(*) FROM quiz_attempt_questions x WHERE x.attempt_id = a.id AND x.answered_at IS NOT NULL) AS answered,
            (SELECT COUNT(*) FROM quiz_attempt_questions x WHERE x.attempt_id = a.id AND x.is_correct) AS correct
     FROM quiz_attempts a JOIN quizzes z ON z.id = a.quiz_id WHERE a.id = ? AND a.user_id = ?`,
    [attemptId, userId]
  );
  const attempt = rows[0];
  if (!attempt) return null;
  return {
    ...attempt,
    isPractice: Boolean(attempt.isPractice),
    total: Number(attempt.total),
    answered: Number(attempt.answered),
    correct: Number(attempt.correct),
  };
}

// Answers of an attempt with the same labels as findPathQuestions
async function findAnswers(attemptId, lessonId) {
  const [rows] = await db.query(
    `SELECT x.question_id AS questionId, x.is_correct AS isCorrect, q.topic, l.id AS lessonId, l.title AS lessonTitle
     FROM quiz_attempt_questions x JOIN questions q ON q.id = x.question_id
     JOIN quizzes z ON z.id = q.quiz_id JOIN lessons l ON l.id = z.lesson_id WHERE x.attempt_id = ?`,
    [attemptId]
  );
  return rows.map((r) => ({
    questionId: r.questionId,
    isCorrect: Boolean(r.isCorrect),
    label: r.lessonId === lessonId ? r.topic || r.lessonTitle : `Review · ${r.lessonTitle}`,
  }));
}

// The question of an attempt with its correct option. optionIds holds the ids that may be picked.
async function findAttemptQuestion(userId, attemptId, questionId) {
  const [rows] = await db.query(
    `SELECT q.difficulty, q.explanation, x.answered_at AS answeredAt, o.id AS optionId, o.is_correct AS isCorrect
     FROM quiz_attempt_questions x JOIN questions q ON q.id = x.question_id
     JOIN question_options o ON o.question_id = q.id JOIN quiz_attempts a ON a.id = x.attempt_id
     WHERE x.attempt_id = ? AND x.question_id = ? AND a.user_id = ?`,
    [attemptId, questionId, userId]
  );
  if (!rows.length) return null;
  return {
    difficulty: rows[0].difficulty,
    explanation: rows[0].explanation,
    isAnswered: rows[0].answeredAt !== null,
    optionIds: rows.map((r) => r.optionId),
    correctOptionId: rows.find((r) => r.isCorrect)?.optionId ?? null,
  };
}

// Saves the answer and its XP. Returns false when the question was already answered.
async function saveAnswer(connection, { attemptId, questionId, optionId, isCorrect, xp }) {
  const [result] = await connection.query(
    `UPDATE quiz_attempt_questions x JOIN quiz_attempts a ON a.id = x.attempt_id
     SET x.option_id = ?, x.is_correct = ?, x.answered_at = CURRENT_TIMESTAMP, a.xp_earned = a.xp_earned + ?
     WHERE x.attempt_id = ? AND x.question_id = ? AND x.answered_at IS NULL`,
    [optionId, isCorrect, xp, attemptId, questionId]
  );
  return result.affectedRows > 0;
}

async function finishAttempt(connection, attemptId, score, xp) {
  await connection.query(
    'UPDATE quiz_attempts SET score_pct = ?, xp_earned = xp_earned + ?, finished_at = CURRENT_TIMESTAMP WHERE id = ?',
    [score, xp, attemptId]
  );
}

// Placement questions: one for the language, then the ones that fit every language
async function findPlacement(languageId) {
  const [rows] = await db.query(
    `SELECT q.id, q.question_text AS text, o.id AS optionId, o.option_text AS optionText, o.is_correct AS isCorrect
     FROM questions q JOIN question_options o ON o.question_id = q.id
     WHERE q.quiz_id IS NULL AND (q.language_id IS NULL OR q.language_id = ?)
     ORDER BY q.language_id IS NULL, q.position, q.id, o.position`,
    [languageId]
  );
  const questions = new Map();
  rows.forEach((r) => {
    if (!questions.has(r.id)) questions.set(r.id, { id: r.id, text: r.text, options: [], correctOptionId: null });
    const question = questions.get(r.id);
    question.options.push({ id: r.optionId, text: r.optionText });
    if (r.isCorrect) question.correctOptionId = r.optionId;
  });
  return [...questions.values()];
}

module.exports = {
  findPathQuestions, findTexts, createAttempt, findAttempt, findAnswers,
  findAttemptQuestion, saveAnswer, finishAttempt, findPlacement,
};
