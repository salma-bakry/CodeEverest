const db = require('../db');
const learners = require('../models/learner.model');
const lessons = require('../models/lesson.model');
const paths = require('../models/path.model');
const quizzes = require('../models/quiz.model');
const { parseId } = require('../validators/common.validator');
const rules = require('../services/learning_rules.service');

const MAX_CODE_LENGTH = 10000;

// Sends 404 and returns null when the lesson is missing or not published
async function lessonOr404(id, res) {
  const lessonId = parseId(id);
  const lesson = lessonId && (await lessons.findPublished(lessonId));
  if (!lesson) res.status(404).json({ message: 'Lesson not found.' });
  return lesson || null;
}

// The list of units and lessons for the sidebar
async function showPath(req, res) {
  const { learner } = req;
  const head = { fullName: learner.fullName, language: learner.language, xp: learner.xp, streak: learner.streak };
  if (!learner.path) return res.json({ ...head, path: null, units: [] });

  const [steps, certificate] = await Promise.all([
    paths.findSteps(learner.id, learner.path.id),
    paths.findCertificate(learner.id, learner.path.id),
  ]);
  const lessonSteps = steps.filter((step) => step.type === 'lesson');
  const units = [];
  lessonSteps.forEach((step) => {
    const title = step.unitTitle ?? 'More lessons';
    let unit = units.find((u) => u.title === title);
    if (!unit) units.push((unit = { title, lessons: [] }));
    unit.lessons.push({
      id: step.lessonId,
      title: step.title,
      summary: step.summary,
      task: step.task,
      grade: step.grade,
      done: step.done,
      taskDone: step.taskDone,
      questionCount: step.questionCount,
    });
  });
  const opened = lessonSteps.filter((step) => step.lastOpenedAt).sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
  res.json({
    ...head,
    path: learner.path,
    units,
    lastLessonId: opened[0]?.lessonId ?? null,
    challengesLeft: steps.filter((step) => step.challengeId && !step.done).length,
    certificate,
  });
}

async function showLesson(req, res) {
  const id = parseId(req.params.id);
  const [lesson] = await Promise.all([lessonOr404(id, res), id && lessons.markOpened(req.learner.id, id)]);
  if (!lesson) return;
  const { taskChecks, quizId, details, ...rest } = lesson;
  res.json({
    lesson: {
      ...rest,
      details: (details ?? '').split(/\n\s*\n/).filter(Boolean),
      hasTaskCheck: JSON.parse(taskChecks || '[]').length > 0,
      hasQuiz: quizId !== null,
    },
  });
}

async function checkTask(req, res) {
  const code = req.body?.code;
  if (typeof code !== 'string' || code.length > MAX_CODE_LENGTH) {
    return res.status(400).json({ message: `Send the code as text, at most ${MAX_CODE_LENGTH} characters.` });
  }
  const lesson = await lessonOr404(req.params.id, res);
  if (!lesson) return;
  if (!rules.taskIsSolved(lesson.taskChecks, code)) return res.json({ solved: false, xp: 0, achievements: [] });

  const { learner } = req;
  res.json(await learners.withUserLock(learner.id, async (connection) => {
    await lessons.markTaskDone(connection, learner.id, lesson.id);
    const xp = await learners.addXp(connection, learner.id, rules.XP.TASK, 'lesson_task', lesson.id);
    await learners.touchStreak(connection, learner.id);
    const achievements = await learners.awardAchievements(connection, learner.id, learner.languageId);
    return { solved: true, xp, achievements };
  }));
}

// What happens after a lesson is completed, by its quiz or directly
async function completeLesson(connection, learner, lesson) {
  const xp = await learners.addXp(connection, learner.id, lesson.xp, 'lesson', lesson.id);
  const pathFinished = learner.path
    ? await paths.finishPathIfDone(connection, learner.id, learner.path.id)
    : false;
  return { xp, pathFinished };
}

// Only for lessons without a quiz. The others are completed by passing the quiz.
async function markComplete(req, res) {
  const lesson = await lessonOr404(req.params.id, res);
  if (!lesson) return;
  if (lesson.quizId) return res.status(409).json({ message: 'Pass the quiz to complete this lesson.' });

  const { learner } = req;
  res.json(await learners.withUserLock(learner.id, async (connection) => {
    await lessons.saveResult(connection, learner.id, lesson.id, null, true);
    await learners.touchStreak(connection, learner.id);
    const done = await completeLesson(connection, learner, lesson);
    const achievements = await learners.awardAchievements(connection, learner.id, learner.languageId);
    return { ...done, achievements };
  }));
}

async function resetProgress(req, res) {
  const { learner } = req;
  if (learner.path) {
    await learners.withUserLock(learner.id, (connection) => lessons.resetPath(connection, learner.id, learner.path.id));
  }
  res.json({ message: 'Your lesson progress was reset.' });
}

// body: { lessonId, difficulty, count }, or { practiceOf: attemptId, count } for a "weak points" round
async function startQuiz(req, res) {
  const body = req.body ?? {};
  const { count } = body;
  if (!Number.isInteger(count) || count < 1 || count > rules.MAX_QUESTIONS) {
    return res.status(400).json({ errors: { count: `Choose 1 to ${rules.MAX_QUESTIONS} questions.` } });
  }

  let { lessonId, difficulty } = body;
  let weakLabels = null;
  let seenIds = [];
  if (body.practiceOf !== undefined) {
    const previousId = parseId(body.practiceOf);
    const previous = previousId && (await quizzes.findAttempt(previousId, req.learner.id));
    if (!previous?.finishedAt) return res.status(404).json({ message: 'Quiz not found.' });
    const answers = await quizzes.findAnswers(previous.id, previous.lessonId);
    weakLabels = rules.weakLabelsOf(answers);
    if (!weakLabels.length) return res.status(409).json({ message: 'There are no weak points to practice.' });
    seenIds = answers.map((a) => a.questionId);
    ({ lessonId, difficulty } = previous);
  }
  if (![0, 1, 2].includes(difficulty)) {
    return res.status(400).json({ errors: { difficulty: 'Choose a difficulty.' } });
  }

  const lesson = await lessonOr404(lessonId, res);
  if (!lesson) return;
  if (!lesson.quizId) return res.status(404).json({ message: 'This lesson has no quiz yet.' });

  const questions = await quizzes.findPathQuestions(lesson);
  const picked = rules.pickQuestions({ questions, difficulty, count, weakLabels, seenIds });
  const questionIds = picked.map((q) => q.id);
  const isPractice = weakLabels !== null;
  const [texts, attemptId] = await Promise.all([
    quizzes.findTexts(questionIds),
    quizzes.createAttempt({ userId: req.learner.id, quizId: lesson.quizId, difficulty, isPractice, questionIds }),
  ]);
  res.status(201).json({
    attemptId,
    isPractice,
    questions: picked.map(({ id, label }) => {
      const question = texts.get(id);
      return { ...question, topic: label, options: rules.shuffle(question.options) };
    }),
  });
}

async function answerQuestion(req, res) {
  const attemptId = parseId(req.params.id);
  const questionId = parseId(req.body?.questionId);
  const optionId = req.body?.optionId;
  const userId = req.session.user.id;
  const question = attemptId && questionId && (await quizzes.findAttemptQuestion(userId, attemptId, questionId));
  if (!question) return res.status(404).json({ message: 'Question not found.' });
  if (!question.optionIds.includes(optionId)) return res.status(400).json({ message: 'Choose one of the answers.' });

  const isCorrect = optionId === question.correctOptionId;
  const answer = { attemptId, questionId, optionId, isCorrect, xp: 0 };
  // Saving checks again that the question is still open, so a double click counts once
  const saved = isCorrect
    ? await learners.withUserLock(userId, async (connection) => {
      const amount = rules.XP.QUESTION[question.difficulty] ?? rules.XP.QUESTION[0];
      answer.xp = await learners.addXp(connection, userId, amount, 'quiz_question', questionId);
      return (await quizzes.saveAnswer(connection, answer)) || { status: 409 };
    })
    : await quizzes.saveAnswer(db, answer);
  if (saved !== true) return res.status(409).json({ message: 'You already answered this question.' });
  res.json({ isCorrect, correctOptionId: question.correctOptionId, explanation: question.explanation, xp: answer.xp });
}

async function finishQuiz(req, res) {
  const attemptId = parseId(req.params.id);
  const { learner } = req;
  if (!attemptId) return res.status(404).json({ message: 'Quiz not found.' });

  const result = await learners.withUserLock(learner.id, async (connection) => {
    const attempt = await quizzes.findAttempt(attemptId, learner.id, connection);
    if (!attempt?.lessonId) return { status: 404, message: 'Quiz not found.' }; // or deleted meanwhile
    if (attempt.finishedAt) return { status: 409, message: 'This quiz is already finished.' };
    if (attempt.answered < attempt.total) return { status: 409, message: 'Answer every question first.' };

    const score = rules.percent(attempt.correct, attempt.total);
    const passed = score >= rules.PASS_SCORE;
    let bonusXp = 0;
    let pathFinished = false;

    // The best grade counts. A practice round can raise it too.
    const [previousGrade, lesson] = await Promise.all([
      lessons.findGrade(connection, learner.id, attempt.lessonId),
      passed ? lessons.findPublished(attempt.lessonId) : null,
    ]);
    await lessons.saveResult(connection, learner.id, attempt.lessonId, score, passed);
    if (score === 100) {
      bonusXp += await learners.addXp(connection, learner.id, rules.XP.PERFECT_QUIZ, 'perfect_quiz', attempt.lessonId);
    }
    if (lesson) {
      const done = await completeLesson(connection, learner, lesson);
      bonusXp += done.xp;
      pathFinished = done.pathFinished;
    }
    await quizzes.finishAttempt(connection, attempt.id, score, bonusXp);
    await learners.touchStreak(connection, learner.id);
    const achievements = await learners.awardAchievements(connection, learner.id, learner.languageId);
    return {
      score, passed, correct: attempt.correct, total: attempt.total,
      previousGrade, bestGrade: Math.max(previousGrade ?? 0, score),
      bonusXp, earnedXp: attempt.xpEarned + bonusXp, pathFinished, achievements,
    };
  });
  if (result.status) return res.status(result.status).json({ message: result.message });
  res.json(result);
}

// Which picture a stop gets on the mountain
function stopType(step, isLast) {
  if (step.type === 'boss_fight') return 'boss';
  if (step.type === 'practice') return 'challenge';
  return step.type === 'lesson' && isLast ? 'project' : step.type;
}

// The stops of the mountain. The page adds the summit, which is the certificate.
async function showRoadmap(req, res) {
  const { learner } = req;
  if (!learner.path) return res.json({ path: null, language: learner.language, stops: [] });

  const [steps, certificate] = await Promise.all([
    paths.findSteps(learner.id, learner.path.id),
    paths.findCertificate(learner.id, learner.path.id),
  ]);
  const milestones = steps.filter((step) => step.isMilestone);
  const current = milestones.findIndex((step) => !step.done);
  const stops = milestones.map((step, i) => {
    const isChallenge = step.challengeId !== null;
    let state = 'locked';
    if (step.done) state = 'completed';
    else if (i === current) state = 'current';
    else if (i === current + 1 && !isChallenge) state = 'available';
    return {
      type: stopType(step, i === milestones.length - 1),
      state,
      title: step.title,
      text: step.summary,
      minutes: step.minutes,
      grade: step.grade,
      href: isChallenge
        ? `playground.html?challenge=${step.challengeId}`
        : `${step.type === 'quiz' ? 'quiz' : 'lesson'}.html?lesson=${step.lessonId}`,
      after: milestones[i - 1]?.title ?? null,
    };
  });
  const next = steps.find((step) => !step.done);
  res.json({
    path: learner.path,
    language: learner.language,
    stops,
    certificate,
    stepsDone: steps.filter((step) => step.done).length,
    stepsTotal: steps.length,
    nextStep: next ? next.title : null,
  });
}

module.exports = {
  showPath, showLesson, checkTask, markComplete, resetProgress,
  startQuiz, answerQuestion, finishQuiz, showRoadmap,
};
