// The rules for grades, XP, levels and paths. No database here, so they are easy to test.
const vm = require('vm');

const XP = Object.freeze({ TASK: 20, PERFECT_QUIZ: 10, QUESTION: [3, 5, 8] }); // easy, medium, hard
const PASS_SCORE = 60;       // quiz result needed to complete a lesson, in percent
const STRONG_TOPIC = 67;     // topics below this count as "needs practice"
const XP_PER_LEVEL = 200;
const MAX_QUESTIONS = 10;
const INTERMEDIATE_SCORE = 4; // correct placement answers (of 5) for the intermediate path

const percent = (part, total) => (total ? Math.round((part / total) * 100) : 0);

const levelFor = (xp) => ({ level: Math.floor(xp / XP_PER_LEVEL) + 1, toNext: XP_PER_LEVEL - (xp % XP_PER_LEVEL) });

// A streak still counts when the last study day was today or yesterday
function currentStreak(streak, lastDay, today, yesterday) {
  return lastDay === today || lastDay === yesterday ? streak : 0;
}

function recommendedDifficulty(level, score) {
  return level === 'advanced' || score >= INTERMEDIATE_SCORE ? 'intermediate' : 'beginner';
}

// Fisher-Yates shuffle (returns a copy)
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Chooses the questions for a quiz.
//   questions: every question of the path: { id, difficulty, label, distance }
//              distance = how many lessons away it is (0 = this lesson)
//   weakLabels: only these topics (practice round), seenIds: shown before, so used last
function pickQuestions({ questions, difficulty, count, weakLabels = null, seenIds = [] }) {
  const closeness = (a, b) =>
    a.distance - b.distance || Math.abs(a.difficulty - difficulty) - Math.abs(b.difficulty - difficulty);
  let pool = shuffle(questions).sort(closeness);
  if (weakLabels) {
    const seen = new Set(seenIds);
    pool = pool.filter((q) => weakLabels.includes(q.label)).sort((a, b) => seen.has(a.id) - seen.has(b.id));
  }
  return shuffle(pool.slice(0, count));
}

// Topics answered below STRONG_TOPIC percent. answers: [{ label, isCorrect }]
function weakLabelsOf(answers) {
  const topics = new Map();
  answers.forEach(({ label, isCorrect }) => {
    const topic = topics.get(label) ?? { right: 0, total: 0 };
    topic.total += 1;
    if (isCorrect) topic.right += 1;
    topics.set(label, topic);
  });
  return [...topics].filter(([, t]) => percent(t.right, t.total) < STRONG_TOPIC).map(([label]) => label);
}

const CHECK_LIMIT_MS = 200;

// taskChecks is a JSON list of [pattern, flags]. All of them must match the code.
// Authors write the patterns, so a very slow one is stopped and counts as "not solved".
function taskIsSolved(taskChecks, code) {
  const checks = JSON.parse(taskChecks || '[]');
  if (!checks.length) return false;
  try {
    return vm.runInNewContext('checks.every((c) => new RegExp(c[0], c[1]).test(code))', { checks, code }, { timeout: CHECK_LIMIT_MS });
  } catch {
    return false;
  }
}

module.exports = {
  XP, PASS_SCORE, MAX_QUESTIONS, percent, levelFor, currentStreak, recommendedDifficulty,
  shuffle, pickQuestions, weakLabelsOf, taskIsSolved,
};
