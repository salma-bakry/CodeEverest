const learners = require('../models/learner.model');
const profiles = require('../models/profile.model');
const quizzes = require('../models/quiz.model');
const adminUsers = require('../models/admin_users.model');
const { recommendedDifficulty } = require('../services/learning_rules.service');
const { cleanUserInput, validateUserInput } = require('../validators/user_admin.validator');
const { DAYS, MINUTES, validatePreferences, validateLevel } = require('../validators/profile.validator');

const hasErrors = (errors) => Object.keys(errors).length > 0;
const COMING_SOON = 'This language is coming soon. Choose another one.';

// The languages, and which ones already have lessons
async function languages(req, res) {
  res.json({ languages: (await learners.findLanguages()).map(({ name, ready }) => ({ name, ready })) });
}

// Returns { id } for a language that students can choose, otherwise { error }.
// Someone who already learns a language may keep it.
async function chooseLanguage(name, currentId = null) {
  const language = (await learners.findLanguages()).find((l) => l.name === name);
  if (!language) return { error: 'Choose a language.' };
  return language.ready || language.id === currentId ? { id: language.id } : { error: COMING_SOON };
}

async function show(req, res) {
  const { learner } = req;
  const [options, choices, all] = await Promise.all([
    profiles.findOptions(), profiles.findChoices(learner.id), learners.findLanguages()]);
  res.json({
    profile: {
      fullName: learner.fullName,
      email: learner.email,
      language: learner.language,
      minutes: learner.dailyMinutes,
      ...choices,
    },
    path: learner.path,
    options: {
      ...options,
      days: DAYS,
      minutes: MINUTES,
      comingSoon: all.filter((l) => !l.ready && l.id !== learner.languageId).map((l) => l.name),
    },
  });
}

// Counts the right placement answers. answers: [{ questionId, optionId }]
async function scorePlacement(languageId, answers) {
  const questions = await quizzes.findPlacement(languageId);
  const picked = new Map((Array.isArray(answers) ? answers : []).map((a) => [a?.questionId, a?.optionId]));
  return {
    score: questions.filter((q) => picked.get(q.id) === q.correctOptionId).length,
    total: questions.length,
  };
}

async function placementQuestions(req, res) {
  const { id: languageId, error } = await chooseLanguage(req.query.language);
  if (error) return res.status(400).json({ errors: { language: error } });
  const questions = await quizzes.findPlacement(languageId);
  res.json({ questions: questions.map(({ id, text, options }) => ({ id, text, options })) });
}

// Shows the result of the test and the path that fits. Nothing is saved yet.
async function placementResult(req, res) {
  const levelError = validateLevel(req.body?.level);
  const { id: languageId, error } = await chooseLanguage(req.body?.language);
  if (levelError || error) return res.status(400).json({ message: levelError ?? error });

  const result = await scorePlacement(languageId, req.body.answers);
  const path = await learners.findPath(languageId, recommendedDifficulty(req.body.level, result.score));
  res.json({ ...result, path });
}

async function finishOnboarding(req, res) {
  const body = req.body ?? {};
  const { goals } = await profiles.findOptions();
  const errors = validatePreferences(body, goals);
  const levelError = validateLevel(body.level);
  if (levelError) errors.level = levelError;
  const { id: languageId, error } = await chooseLanguage(body.language);
  if (error) errors.language = error;
  if (hasErrors(errors)) return res.status(400).json({ errors });

  const userId = req.session.user.id;
  const { score } = await scorePlacement(languageId, body.answers);
  const path = await learners.findPath(languageId, recommendedDifficulty(body.level, score));
  await learners.withUserLock(userId, (connection) => profiles.save(connection, userId, {
    level: body.level,
    placementScore: score,
    languageId,
    pathId: path?.id ?? null,
    minutes: body.minutes,
    goals: body.goals,
    days: body.days,
  }));
  res.json({ path, score });
}

async function update(req, res) {
  const body = req.body ?? {};
  const { learner } = req;
  const { goals } = await profiles.findOptions();
  const account = { ...cleanUserInput(body), password: '' }; // the password is not changed here
  const errors = { ...validatePreferences(body, goals), ...validateUserInput(account, { requirePassword: false }) };
  const { id: languageId, error: languageError } = await chooseLanguage(body.language, learner.languageId);
  if (languageError) errors.language = languageError;
  if (hasErrors(errors)) return res.status(400).json({ errors });

  // A new language means a new path. Progress on the old path is kept.
  const path = languageId === learner.languageId
    ? learner.path
    : await learners.findPath(languageId, recommendedDifficulty(learner.level, 0));
  try {
    await adminUsers.updateDetails(learner.id, account);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ errors: { email: 'This email is already registered.' } });
    }
    throw error;
  }
  await learners.withUserLock(learner.id, (connection) => profiles.save(connection, learner.id, {
    level: learner.level,
    placementScore: learner.placementScore,
    languageId,
    pathId: path?.id ?? null,
    minutes: body.minutes,
    goals: body.goals,
    days: body.days,
  }));
  res.json({ message: 'Your changes were saved.', path });
}

module.exports = { languages, show, placementQuestions, placementResult, finishOnboarding, update };
