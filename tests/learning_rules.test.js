const rules = require('../src/services/learning_rules.service');
const course = require('../database/content/python.json');

test('levels go up every 200 XP', () => {
  expect(rules.levelFor(0)).toEqual({ level: 1, toNext: 200 });
  expect(rules.levelFor(199)).toEqual({ level: 1, toNext: 1 });
  expect(rules.levelFor(200)).toEqual({ level: 2, toNext: 200 });
});

test('a streak ends after a missed day', () => {
  expect(rules.currentStreak(5, '2026-03-02', '2026-03-02', '2026-03-01')).toBe(5);
  expect(rules.currentStreak(5, '2026-03-01', '2026-03-02', '2026-03-01')).toBe(5);
  expect(rules.currentStreak(5, '2026-02-28', '2026-03-02', '2026-03-01')).toBe(0);
  expect(rules.currentStreak(0, null, '2026-03-02', '2026-03-01')).toBe(0);
});

test('experience or 4 right answers lead to the intermediate path', () => {
  expect(rules.recommendedDifficulty('beginner', 3)).toBe('beginner');
  expect(rules.recommendedDifficulty('beginner', 4)).toBe('intermediate');
  expect(rules.recommendedDifficulty('advanced', 0)).toBe('intermediate');
});

describe('pickQuestions', () => {
  const questions = [
    ...[0, 0, 1, 1, 2, 2].map((difficulty, i) => ({ id: i + 1, difficulty, label: i % 2 ? 'Loops' : 'Lists', distance: 0 })),
    ...[0, 1, 2].map((difficulty, i) => ({ id: i + 10, difficulty, label: 'Review · Near', distance: 1 })),
    ...[0, 1, 2].map((difficulty, i) => ({ id: i + 20, difficulty, label: 'Review · Far', distance: 5 })),
  ];
  const ids = (options) => rules.pickQuestions({ questions, ...options }).map((q) => q.id).sort((a, b) => a - b);

  test('prefers the chosen difficulty of this lesson', () => {
    expect(ids({ difficulty: 2, count: 2 })).toEqual([5, 6]);
  });
  test('fills up with the closest lessons and never repeats a question', () => {
    expect(ids({ difficulty: 1, count: 9 })).toEqual([1, 2, 3, 4, 5, 6, 10, 11, 12]);
  });
  test('a practice round uses weak topics only, new questions first', () => {
    expect(ids({ difficulty: 0, count: 2, weakLabels: ['Loops'], seenIds: [2] })).toEqual([4, 6]);
    expect(ids({ difficulty: 0, count: 10, weakLabels: ['Loops'], seenIds: [2] })).toEqual([2, 4, 6]);
  });
});

test('topics below 67% are weak', () => {
  const answer = (label, isCorrect) => ({ label, isCorrect });
  expect(rules.weakLabelsOf([
    answer('A', true), answer('A', true), answer('A', false), answer('B', true), answer('B', false), answer('C', true),
  ])).toEqual(['B']);
});

describe('lesson tasks', () => {
  const checksOf = (title) => JSON.stringify(course.units.flatMap((u) => u.lessons).find((l) => l.title === title).taskChecks);

  test('accept a solution and refuse the example code', () => {
    expect(rules.taskIsSolved(checksOf('Hello, Python'), 'print("Sara")')).toBe(true);
    expect(rules.taskIsSolved(checksOf('Hello, Python'), 'print("Hello, Everest!")')).toBe(false);
    expect(rules.taskIsSolved(checksOf('Arguments & returns'), 'climb(5000, step=250)')).toBe(true);
  });
  test('no example solves its own task', () => {
    course.units.flatMap((u) => u.lessons).forEach((lesson) => {
      expect([lesson.title, rules.taskIsSolved(JSON.stringify(lesson.taskChecks), lesson.exampleCode)]).toEqual([lesson.title, false]);
    });
  });
  test('a lesson without checks is never solved', () => {
    expect(rules.taskIsSolved(null, 'anything')).toBe(false);
  });
  test('long code is checked quickly', () => {
    const started = Date.now();
    course.units.flatMap((u) => u.lessons).forEach((lesson) => {
      ['print(', 'x[', '"a" ', 'range( 4', 'print("a'].forEach((part) => {
        rules.taskIsSolved(JSON.stringify(lesson.taskChecks), part.repeat(10000 / part.length));
      });
    });
    expect(Date.now() - started).toBeLessThan(3000);
  });
});
