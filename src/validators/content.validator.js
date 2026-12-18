const { CONTENT_STATUSES } = require('../services/content_workflow.service');
const { parseId } = require('./common.validator');

const LEVELS = ['beginner', 'intermediate', 'advanced'];
const CHALLENGE_LEVELS = ['easy', 'medium', 'hard'];
const MAX = Object.freeze({ title: 150, unit: 150, summary: 500, text: 20000, short: 255, option: 500, topic: 80, comment: 1000 });
const MIN_QUESTIONS = 5;
const MAX_QUESTIONS = 50;
const MAX_TESTS = 20;
const MAX_HINTS = 10;
const MAX_CHECKS = 10;
const MAX_MILESTONES = 11; // the mountain has 12 places and the last one is the summit
const MAX_STEPS = 200;

const isChallenge = (type) => type === 'challenge' || type === 'boss_fight';
const textOf = (value) => (typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim() : '');
const codeOf = (value) => (typeof value === 'string' ? value.replace(/\r\n/g, '\n').trimEnd() : '');
const listOf = (value) => (Array.isArray(value) ? value : []);
const numberOf = (value, fallback) => (Number.isInteger(value) ? value : fallback);

// Returns an object of problems, empty when the status is valid
function validateStatusInput(body = {}) {
  if (!CONTENT_STATUSES.includes(body.status)) {
    return { status: `Status must be one of: ${CONTENT_STATUSES.join(', ')}.` };
  }
  return {};
}

// "How the task is checked": one line per check. Normal text must appear in the student's
// code (spaces do not matter). A line such as /print\(.+\)/i is a pattern.
function parseTaskCheck(line) {
  const pattern = line.match(/^\/(.+)\/([a-z]*)$/);
  if (pattern) {
    try { new RegExp(pattern[1], pattern[2]); } catch { return null; }
    return [pattern[1], pattern[2]];
  }
  const parts = line.match(/\w+|[^\w\s]/g).map((part) => part.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'));
  return [parts.join('\\s*'), '', line]; // the line itself is kept to show it again in the editor
}

const showTaskCheck = ([pattern, flags, line]) => line ?? `/${pattern}/${flags}`;

function cleanQuestion(question) {
  return {
    id: parseId(question?.id),
    topic: textOf(question?.topic),
    difficulty: numberOf(question?.difficulty, 0),
    text: textOf(question?.text),
    explanation: textOf(question?.explanation),
    options: listOf(question?.options).map(textOf),
    correct: numberOf(question?.correct, -1),
  };
}

// Keeps only the fields that belong to this type, as the right kind of value
function cleanContent(type, body) {
  const source = body && typeof body === 'object' ? body : {};
  const input = { title: textOf(source.title), difficulty: source.difficulty };
  if (type === 'path') return { ...input, language: textOf(source.language), summary: textOf(source.summary) };
  if (type === 'lesson') {
    return {
      ...input,
      summary: textOf(source.summary),
      pathId: parseId(source.pathId),
      unit: textOf(source.unit),
      explanation: textOf(source.explanation),
      details: textOf(source.details),
      exampleCode: codeOf(source.exampleCode),
      task: textOf(source.task),
      taskChecks: textOf(source.taskChecks).split('\n').map((line) => line.trim()).filter(Boolean),
      minutes: numberOf(source.minutes, 0),
    };
  }
  if (type === 'quiz') {
    return {
      ...input,
      summary: textOf(source.summary),
      lessonId: parseId(source.lessonId),
      questions: listOf(source.questions).map(cleanQuestion),
    };
  }
  return {
    ...input,
    language: textOf(source.language),
    instructions: textOf(source.instructions),
    starterCode: codeOf(source.starterCode),
    exampleInput: textOf(source.exampleInput),
    exampleOutput: textOf(source.exampleOutput),
    xp: numberOf(source.xp, -1),
    hints: listOf(source.hints).map(textOf).filter(Boolean),
    tests: listOf(source.tests).map((test) => ({
      input: textOf(test?.input), expected: codeOf(test?.expected), hidden: test?.hidden === true,
    })),
  };
}

function questionProblem(question) {
  if (!question.text) return 'write the question.';
  if (question.text.length > MAX.text || question.explanation.length > MAX.text) return 'the text is too long.';
  if (question.topic.length > MAX.topic) return `the topic can have at most ${MAX.topic} characters.`;
  if (![0, 1, 2].includes(question.difficulty)) return 'choose a difficulty.';
  if (question.options.length < 2 || question.options.length > 6) return 'add 2 to 6 answers.';
  if (question.options.some((option) => !option || option.length > MAX.option)) return 'fill in every answer.';
  if (new Set(question.options).size !== question.options.length) return 'two answers are the same.';
  if (question.correct < 0 || question.correct >= question.options.length) return 'mark the correct answer.';
  return null;
}

function questionsProblem(questions) {
  if (questions.length > MAX_QUESTIONS) return `Use at most ${MAX_QUESTIONS} questions.`;
  const index = questions.findIndex(questionProblem);
  return index < 0 ? null : `Question ${index + 1}: ${questionProblem(questions[index])}`;
}

// Rules that every save must follow, also for a draft
function validateContent(type, input) {
  const errors = {};
  const limit = (max, ...fields) => fields.forEach((field) => {
    if (input[field]?.length > max) errors[field] = `Use at most ${max} characters.`;
  });

  if (input.title.length < 3 || input.title.length > MAX.title) {
    errors.title = `Enter a title between 3 and ${MAX.title} characters.`;
  }
  if (!(isChallenge(type) ? CHALLENGE_LEVELS : LEVELS).includes(input.difficulty)) errors.difficulty = 'Choose a difficulty.';
  if ('language' in input && !input.language) errors.language = 'Choose a language.';
  limit(MAX.summary, 'summary');
  limit(MAX.unit, 'unit');
  limit(MAX.text, 'explanation', 'details', 'exampleCode', 'task', 'instructions', 'starterCode');
  limit(MAX.short, 'exampleInput', 'exampleOutput');

  if (type === 'lesson') {
    if (input.minutes < 1 || input.minutes > 240) errors.minutes = 'Enter 1 to 240 minutes.';
    if (input.pathId && !input.unit) errors.unit = 'Enter the unit this lesson belongs to.';
    if (input.taskChecks.length > MAX_CHECKS) errors.taskChecks = `Use at most ${MAX_CHECKS} checks.`;
    else if (!input.taskChecks.every(parseTaskCheck)) errors.taskChecks = 'One of the /patterns/ is not valid.';
  }
  if (type === 'quiz') {
    if (!input.lessonId) errors.lessonId = 'Choose the lesson this quiz belongs to.';
    const problem = questionsProblem(input.questions);
    if (problem) errors.questions = problem;
  }
  if (isChallenge(type)) {
    if (input.xp < 0 || input.xp > 500) errors.xp = 'Enter 0 to 500 XP.';
    if (input.hints.length > MAX_HINTS) errors.hints = `Use at most ${MAX_HINTS} hints.`;
    if (input.tests.length > MAX_TESTS) errors.tests = `Use at most ${MAX_TESTS} tests.`;
    else if (input.tests.some((test) => !test.input || !test.expected)) errors.tests = 'Every test needs a call and an expected result.';
  }
  return errors;
}

// What is still missing before it can be reviewed. Works for saved content and for new input.
function getSubmitProblems(type, item) {
  const errors = {};
  if (isChallenge(type)) {
    if (!item.instructions) errors.instructions = 'Write the instructions first.';
    if (!item.tests.length) errors.tests = 'Add at least one test.';
    return errors;
  }
  if (!item.summary) errors.summary = 'Add a short summary first.';
  if (type === 'lesson') {
    if (!item.pathId) errors.pathId = 'Choose a learning path first.';
    if (!item.explanation) errors.explanation = 'Write the lesson text first.';
  }
  if (type === 'quiz' && item.questions.length < MIN_QUESTIONS) {
    errors.questions = `Add at least ${MIN_QUESTIONS} questions first.`;
  }
  return errors;
}

const hasLiveLesson = (steps) => steps.some((step) => step.type === 'lesson' && step.status === 'published');

// What is still missing before content can go live. A path may wait for review while it is empty,
// but students must find at least one lesson in it.
function getPublishProblems(type, item) {
  const errors = getSubmitProblems(type, item);
  if (type === 'path' && !hasLiveLesson(item.steps)) errors.steps = 'Publish at least one lesson of this path first.';
  return errors;
}

// steps: [{ type, id, milestone }]. choices: the content that may be in this path.
function validateSteps(steps, choices) {
  if (!Array.isArray(steps) || steps.length > MAX_STEPS) return `Send a list of at most ${MAX_STEPS} steps.`;
  const keyOf = (step) => `${step?.type}:${step?.id}`;
  const allowed = new Set(choices.map(keyOf));
  if (new Set(steps.map(keyOf)).size !== steps.length) return 'The same step is in the list twice.';
  if (!steps.every((step) => allowed.has(keyOf(step)))) return 'One of the steps cannot be in this path.';
  if (steps.filter((step) => step.milestone === true).length > MAX_MILESTONES) {
    return `The roadmap has room for ${MAX_MILESTONES} stops.`;
  }
  return null;
}

module.exports = {
  MAX,
  MAX_MILESTONES,
  validateStatusInput,
  cleanContent,
  validateContent,
  getSubmitProblems,
  getPublishProblems,
  validateSteps,
  parseTaskCheck,
  showTaskCheck,
};
