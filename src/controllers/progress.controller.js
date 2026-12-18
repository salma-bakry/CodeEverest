const db = require('../db');
const learners = require('../models/learner.model');
const paths = require('../models/path.model');
const progress = require('../models/progress.model');
const { dayKey, startOfWeek } = require('../services/date.service');
const { percent, PASS_SCORE } = require('../services/learning_rules.service');
const { parseId } = require('../validators/common.validator');
const { DAYS } = require('../validators/profile.validator');

const mondayFirst = (date) => (date.getDay() + 6) % 7;

// Lessons grouped by unit. skill = average grade, where lessons not done yet count as 0.
function unitsOf(lessonSteps) {
  const units = [];
  lessonSteps.forEach((step) => {
    const title = step.unitTitle ?? 'More lessons';
    let unit = units.find((u) => u.title === title);
    if (!unit) units.push((unit = { title, done: 0, total: 0, grades: 0 }));
    unit.total += 1;
    if (step.done) {
      unit.done += 1;
      unit.grades += step.grade ?? 100;
    }
  });
  return units.map(({ grades, ...unit }) => ({ ...unit, skill: Math.round(grades / unit.total) }));
}

// The first step that is not done, and why it is a good idea
function recommend(steps) {
  const step = steps.find((s) => !s.done);
  if (!step) return null;
  const isChallenge = step.challengeId !== null;

  let reason = 'This is the next step on your path.';
  if (isChallenge) reason = 'You finished the lessons before this one. Put them to work in a coding challenge.';
  else if (step.grade !== null) {
    reason = `You scored ${step.grade}% on this quiz. Read the lesson again and reach ${PASS_SCORE}% to complete it.`;
  }
  return {
    type: isChallenge ? 'challenge' : 'lesson',
    title: step.title,
    unit: step.unitTitle,
    minutes: step.minutes,
    xp: step.xp,
    reason,
    href: isChallenge ? `playground.html?challenge=${step.challengeId}` : `lesson.html?lesson=${step.lessonId}`,
  };
}

const ACHIEVEMENT_PROGRESS = {
  streak_7: (t) => `${Math.min(t.longestStreak, 7)} / 7 days`,
  streak_30: (t) => `${Math.min(t.longestStreak, 30)} / 30 days`,
  quiz_ace: (t) => (t.bestGrade ? `Best: ${t.bestGrade}%` : 'Not started'),
  bug_squasher: (t) => `${Math.min(t.playground + t.tasks, 10)} / 10 solved`,
  practice_master: (t) => `${t.practice} / ${t.practiceTotal} solved`,
};

// Everything the dashboard and the progress page show
async function overview(req, res) {
  const { learner } = req;
  const [steps, certificate, totals, quizzes, topics, recent, thisWeek, achievements] = await Promise.all([
    learner.path ? paths.findSteps(learner.id, learner.path.id) : [],
    learner.path ? paths.findCertificate(learner.id, learner.path.id) : null,
    learners.findTotals(db, learner.id, learner.languageId),
    progress.findQuizSummary(learner.id),
    progress.findTopics(learner.id),
    progress.findEvents(learner.id, { limit: 6 }),
    progress.findEvents(learner.id, { since: startOfWeek() }),
    progress.findAchievements(learner.id),
  ]);
  const lessonSteps = steps.filter((step) => step.type === 'lesson');
  const stepsDone = steps.filter((step) => step.done).length;

  const days = DAYS.map((day) => ({ day, minutes: 0 }));
  thisWeek.forEach((event) => { days[mondayFirst(event.at)].minutes += event.minutes; });

  const progressText = (achievement) => {
    if (achievement.earnedAt) return null;
    if (achievement.code === 'summit') return `${stepsDone} / ${steps.length} steps`;
    return ACHIEVEMENT_PROGRESS[achievement.code]?.(totals) ?? 'Not started';
  };

  res.json({
    fullName: learner.fullName,
    language: learner.language,
    path: learner.path,
    xp: learner.xp,
    level: learner.xpLevel,
    streak: { days: learner.streak, longest: learner.longestStreak },
    lessons: { done: lessonSteps.filter((step) => step.done).length, total: lessonSteps.length },
    steps: { done: stepsDone, total: steps.length, percent: percent(stepsDone, steps.length) },
    units: unitsOf(lessonSteps),
    quizzes,
    challenges: {
      playground: totals.playground,
      tasks: totals.tasks,
      practice: totals.practice,
      practiceTotal: totals.practiceTotal,
    },
    topics,
    recent: recent.map(({ type, title, at, xp, score }) => ({ type, title, at, xp, score })),
    week: { days, today: mondayFirst(new Date()) },
    recommended: recommend(steps),
    certificate,
    achievements: achievements.map((a) => ({ ...a, progress: progressText(a) })),
  });
}

async function goals(req, res) {
  const { id, dailyMinutes } = req.learner;
  res.json({
    goals: await progress.findDailyGoals(id, dayKey(), [
      { key: 'study', text: `Study for ${dailyMinutes} minutes` },
      { key: 'lesson', text: dailyMinutes >= 60 ? 'Finish 2 lessons' : 'Finish 1 lesson' },
      { key: 'quiz', text: 'Pass 1 quiz' },
    ]),
  });
}

async function updateGoal(req, res) {
  const id = parseId(req.params.id);
  const done = req.body?.done;
  if (typeof done !== 'boolean') return res.status(400).json({ message: 'done must be true or false.' });
  if (!id || !(await progress.setGoalDone(req.learner.id, id, done))) {
    return res.status(404).json({ message: 'Goal not found.' });
  }
  res.json({ done });
}

module.exports = { overview, goals, updateGoal };
