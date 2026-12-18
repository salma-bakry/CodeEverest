const { cleanContent, validateContent, getSubmitProblems, getPublishProblems, validateSteps, parseTaskCheck } = require('../src/validators/content.validator');
const { editMode, deleteMode, permissionFor } = require('../src/services/content_workflow.service');
const { canChange } = require('../src/services/permission_rules.service');
const { taskIsSolved } = require('../src/services/learning_rules.service');

const question = (change = {}) => ({ text: 'What?', options: ['a', 'b'], correct: 1, difficulty: 0, ...change });
const problemsOf = (type, body) => validateContent(type, cleanContent(type, body));

describe('content rules', () => {
  test('a new draft needs little, but a title, difficulty and language', () => {
    expect(problemsOf('path', { title: 'Web basics', difficulty: 'beginner', language: 'JavaScript' })).toEqual({});
    expect(Object.keys(problemsOf('path', {}))).toEqual(['title', 'difficulty', 'language']);
    expect(Object.keys(problemsOf('challenge', { title: 'Loops', difficulty: 'beginner', language: 'Python', xp: 20 }))).toEqual(['difficulty']);
  });

  test('every question needs different answers and one correct one', () => {
    const quiz = (...questions) => problemsOf('quiz', { title: 'Loops', difficulty: 'beginner', lessonId: 3, questions }).questions;
    expect(quiz(question())).toBeUndefined();
    expect(quiz(question(), question({ correct: 2 }))).toBe('Question 2: mark the correct answer.');
    expect(quiz(question({ options: ['a', 'a'] }))).toMatch('two answers are the same');
    expect(quiz(question({ options: ['a'] }))).toMatch('2 to 6');
    expect(quiz(null)).toMatch('write the question');
  });

  test('unfinished content cannot be sent for review', () => {
    expect(Object.keys(getSubmitProblems('lesson', { summary: '', pathId: null, explanation: '' }))).toEqual(['summary', 'pathId', 'explanation']);
    expect(getSubmitProblems('quiz', { summary: 'x', questions: [question()] })).toHaveProperty('questions');
    expect(getSubmitProblems('boss_fight', { instructions: 'x', tests: [] })).toHaveProperty('tests');
  });

  test('an empty path can wait for review, but cannot go live', () => {
    const path = (...steps) => ({ summary: 'x', steps });
    expect(getSubmitProblems('path', path())).toEqual({});
    expect(getPublishProblems('path', path())).toHaveProperty('steps');
    expect(getPublishProblems('path', path({ type: 'lesson', status: 'in_review' }, { type: 'quiz', status: 'published' }))).toHaveProperty('steps');
    expect(getPublishProblems('path', path({ type: 'lesson', status: 'published' }))).toEqual({});
  });

  test('a path only takes known steps, once, with at most 11 roadmap stops', () => {
    const choices = Array.from({ length: 12 }, (_, i) => ({ type: 'lesson', id: i + 1 }));
    const all = choices.map((c) => ({ ...c, milestone: true }));
    expect(validateSteps(all.slice(1), choices)).toBeNull();
    expect(validateSteps(all, choices)).toMatch('11 stops');
    expect(validateSteps([{ type: 'quiz', id: 1 }], choices)).toMatch('cannot be');
    expect(validateSteps([choices[0], choices[0]], choices)).toMatch('twice');
    expect(validateSteps('all', choices)).toMatch('list');
  });

  test('task checks are plain text or a /pattern/, and a slow pattern is stopped', () => {
    const solved = (line, code) => taskIsSolved(JSON.stringify([parseTaskCheck(line)]), code);
    expect(solved('print( "Hi" )', 'print("Hi")')).toBe(true);
    expect(solved('x=5', 'x = 5')).toBe(true);
    expect(solved('x = 5', 'x = 6')).toBe(false);
    expect(solved('x = 5', 'x=5')).toBe(true);
    expect(solved('a.b', 'aXb')).toBe(false);
    expect(solved('/PRINT\\(.+\\)/i', 'print(1)')).toBe(true);
    expect(parseTaskCheck('/(/')).toBeNull();
    const started = Date.now();
    expect(solved('/^(a+)+$/', `${'a'.repeat(40)}!`)).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test('authors edit drafts only and can never get administrator permissions', () => {
    expect(['draft', 'in_review', 'published'].map((s) => editMode(s, 'content_author'))).toEqual(['now', 'now', 'approval']);
    expect(editMode('published', 'administrator')).toBe('now');
    expect(editMode('draft', 'student')).toBeNull();
    expect(deleteMode('draft', 'content_author', false)).toBe('now');
    expect(deleteMode('draft', 'content_author', true)).toBe('approval');
    expect(deleteMode('published', 'administrator', true)).toBe('now');
    expect([permissionFor('draft', 'in_review'), permissionFor('in_review', 'published'), permissionFor('in_review', 'draft'), permissionFor('published', 'draft')])
      .toEqual(['submit', 'publish', 'approve', 'publish']);
    expect(canChange({ key: 'publish' }, 'content_author')).toBe(false);
    expect(canChange({ key: 'create' }, 'content_author')).toBe(true);
    expect(canChange({ key: 'manage-roles', lockedForAdmin: true }, 'administrator')).toBe(false);
    expect(canChange({ key: 'create' }, 'student')).toBe(false);
  });
});
