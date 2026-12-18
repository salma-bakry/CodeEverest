const { app, db, request, emailFor, createUser, loginAs, cleanUp, PASSWORD } = require('./helpers');

afterAll(cleanUp);

const preferences = { goals: ['Learn for fun'], days: ['Mon', 'Fri'], minutes: 30 };
const onboard = (agent, language = 'Python') =>
  agent.post('/api/profile/onboarding').send({ level: 'beginner', language, answers: [], ...preferences });

async function learner(name) {
  const agent = await loginAs(name);
  const res = await onboard(agent);
  if (res.status !== 200) throw new Error(res.text);
  const { body } = await agent.get('/api/learning/path');
  return Object.assign(agent, { lessons: body.units.flatMap((u) => u.lessons) });
}

// Answers every question. `right` decides which ones are answered correctly.
async function takeQuiz(agent, body, right = () => true) {
  const { body: quiz } = await agent.post('/api/learning/quizzes').send(body);
  const [options] = await db.query(
    'SELECT id, question_id AS questionId, is_correct AS ok FROM question_options WHERE question_id IN (?)', [quiz.questions.map((q) => q.id)]);
  let xp = 0;
  for (const [i, question] of quiz.questions.entries()) {
    const option = options.find((o) => o.questionId === question.id && Boolean(o.ok) === right(i));
    const res = await agent.post(`/api/learning/quizzes/${quiz.attemptId}/answers`).send({ questionId: question.id, optionId: option.id });
    expect(res.body.isCorrect).toBe(right(i));
    xp += res.body.xp;
  }
  const finish = await agent.post(`/api/learning/quizzes/${quiz.attemptId}/finish`);
  return { quiz, xp, result: finish.body, options };
}

const xpOf = async (agent) => (await agent.get('/api/auth/me')).body.xp;

describe('getting started', () => {
  test('every learning address needs a login, and onboarding first', async () => {
    const urls = ['/api/profile', '/api/learning/path', '/api/roadmap', '/api/playground/challenges', '/api/progress', '/api/progress/goals'];
    const agent = await loginAs('newbie');
    for (const url of urls) {
      expect([url, (await request(app).get(url)).status]).toEqual([url, 401]);
      const res = await agent.get(url);
      expect([url, res.status, res.body.onboarding]).toEqual([url, 409, true]);
    }
    expect((await agent.get('/api/auth/me')).body.home).toBe('/pages/onboarding.html');
  });

  test('the placement test hides the answers and chooses a path', async () => {
    const agent = await loginAs('placement');
    const { body } = await agent.get('/api/profile/placement?language=Python');
    expect(body.questions).toHaveLength(5);
    expect(JSON.stringify(body)).not.toMatch(/correct/i);

    const [right] = await db.query('SELECT id, question_id FROM question_options WHERE is_correct AND question_id IN (?)', [body.questions.map((q) => q.id)]);
    const answers = right.map((o) => ({ questionId: o.question_id, optionId: o.id }));
    const result = await agent.post('/api/profile/placement').send({ level: 'beginner', language: 'Python', answers });
    expect(result.body).toMatchObject({ score: 5, total: 5, path: { title: 'Python Fundamentals' } });
  });

  test('a language without lessons is coming soon, and the server refuses it', async () => {
    const agent = await loginAs('cpp');
    const { body } = await agent.get('/api/profile/languages');
    const ready = Object.fromEntries(body.languages.map((l) => [l.name, l.ready]));
    expect(ready).toMatchObject({ Python: true, 'C++': false });
    const refused = await onboard(agent, 'C++');
    expect([refused.status, refused.body.errors.language]).toEqual([400, 'This language is coming soon. Choose another one.']);
    expect((await agent.get('/api/profile/placement?language=C%2B%2B')).status).toBe(400);
    expect((await agent.post('/api/profile/placement').send({ level: 'beginner', language: 'C++', answers: [] })).status).toBe(400);

    // Someone who chose it earlier keeps it
    await db.query(
      "INSERT INTO learner_profiles (user_id, level, language_id) SELECT ?, 'beginner', id FROM programming_languages WHERE name = 'C++'", [agent.user.id]);
    const { profile, options } = (await agent.get('/api/profile')).body;
    expect(options.comingSoon).not.toContain('C++');
    const save = (language) => agent.put('/api/profile').send({ fullName: profile.fullName, email: profile.email, language, ...preferences });
    expect((await save('C++')).status).toBe(200);
    expect((await save('HTML & CSS')).body.errors).toHaveProperty('language');
    expect((await agent.get('/api/learning/path')).body.path).toBeNull();
    expect((await agent.get('/api/roadmap')).body.stops).toEqual([]);
    expect((await agent.get('/api/progress')).status).toBe(200);
  });

  test('refuses wrong preferences', async () => {
    const agent = await loginAs('badprefs');
    const res = await agent.post('/api/profile/onboarding').send({ level: 'x', language: 'Klingon', goals: ['Fly'], days: [], minutes: 7 });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.errors).sort()).toEqual(['days', 'goals', 'language', 'level', 'minutes']);
  });

  test('the profile can be read and changed', async () => {
    const agent = await learner('profile');
    const taken = await createUser('profile2');
    const { body } = await agent.get('/api/profile');
    expect(body.profile).toMatchObject({ language: 'Python', goals: ['Learn for fun'], days: ['Mon', 'Fri'], minutes: 30 });

    const change = { fullName: 'Autotest Renamed', email: agent.user.email, language: 'JavaScript', goals: ['Get a job'], days: ['Sun'], minutes: 60 };
    expect((await agent.put('/api/profile').send(change)).status).toBe(200);
    expect((await agent.get('/api/profile')).body.profile).toEqual(change);
    expect((await agent.get('/api/auth/me')).body.user.fullName).toBe('Autotest Renamed');
    expect((await agent.put('/api/profile').send({ ...change, email: taken.email })).status).toBe(409);
  });
});

describe('lessons and quizzes', () => {
  test('the path has 19 lessons and a lesson shows its text', async () => {
    const agent = await learner('reader');
    expect(agent.lessons).toHaveLength(19);
    const { body } = await agent.get(`/api/learning/lessons/${agent.lessons[0].id}`);
    expect(body.lesson).toMatchObject({ title: 'Hello, Python', hasQuiz: true, hasTaskCheck: true });
    expect(body.lesson.details).toHaveLength(3);
    expect(body.lesson.taskChecks).toBeUndefined();
    expect((await agent.get('/api/learning/lessons/999999999')).status).toBe(404);
    expect((await agent.get('/api/learning/lessons/1%20OR%201')).status).toBe(404);
  });

  test('a perfect quiz completes the lesson, and XP is paid only once', async () => {
    const agent = await learner('quiz');
    const lessonId = agent.lessons[0].id;
    const first = await takeQuiz(agent, { lessonId, difficulty: 0, count: 2 });
    expect(JSON.stringify(first.quiz)).not.toMatch(/correct/i);
    expect(first.result).toMatchObject({ score: 100, passed: true, bonusXp: 50 }); // 40 lesson + 10 perfect
    expect(first.result.achievements.map((a) => a.title).sort()).toEqual(['First steps', 'Quiz ace']);
    expect(await xpOf(agent)).toBe(first.xp + 50);

    const all = await takeQuiz(agent, { lessonId, difficulty: 0, count: 6 });
    expect(all.result.bonusXp).toBe(0);
    const before = await xpOf(agent);
    const again = await takeQuiz(agent, { lessonId, difficulty: 0, count: 6 });
    expect(again.xp + again.result.bonusXp).toBe(0);
    expect(await xpOf(agent)).toBe(before);

    const { body } = await agent.get('/api/progress');
    expect(body).toMatchObject({ lessons: { done: 1, total: 19 }, streak: { days: 1, longest: 1 }, quizzes: { total: 3, average: 100 } });
    expect(body.recommended.title).toBe('Variables');
    expect(body.week.days[body.week.today].minutes).toBeGreaterThanOrEqual(5);
  });

  test('a failed quiz does not complete the lesson, and the best grade stays', async () => {
    const agent = await learner('fail');
    const lessonId = agent.lessons[1].id;
    const failed = await takeQuiz(agent, { lessonId, difficulty: 1, count: 2 }, (i) => i === 0);
    expect(failed.result).toMatchObject({ score: 50, passed: false, bonusXp: 0 });
    await takeQuiz(agent, { lessonId, difficulty: 1, count: 2 }, () => false);
    const { body } = await agent.get('/api/learning/path');
    expect(body.units[0].lessons[1]).toMatchObject({ done: false, grade: 50 });
    expect(body.lastLessonId).toBe(lessonId);

  });

  test('a practice round can raise the grade and complete the lesson, but never lowers the grade', async () => {
    const agent = await learner('practice');
    const lessonId = agent.lessons[1].id;
    const shown = async () => (await agent.get('/api/learning/path')).body.units[0].lessons[1];
    const failed = await takeQuiz(agent, { lessonId, difficulty: 1, count: 2 }, (i) => i === 0);
    expect(failed.result).toMatchObject({ previousGrade: null, bestGrade: 50 });

    const worse = await takeQuiz(agent, { practiceOf: failed.quiz.attemptId, count: 3 }, () => false);
    expect(worse.quiz.isPractice).toBe(true);
    expect(worse.result).toMatchObject({ score: 0, previousGrade: 50, bestGrade: 50, bonusXp: 0 });
    expect(await shown()).toMatchObject({ done: false, grade: 50 });

    const better = await takeQuiz(agent, { practiceOf: failed.quiz.attemptId, count: 3 });
    expect(better.result).toMatchObject({ score: 100, passed: true, previousGrade: 50, bestGrade: 100 });
    expect(better.result.bonusXp).toBeGreaterThan(0);
    expect(await shown()).toMatchObject({ done: true, grade: 100 });
  });

  test('rules of one quiz', async () => {
    const agent = await learner('rules');
    const other = await learner('other');
    const lessonId = agent.lessons[2].id;
    for (const body of [{ count: 0 }, { count: 11 }, { count: '3' }, { count: 3, difficulty: 9 }]) {
      expect((await agent.post('/api/learning/quizzes').send({ lessonId, difficulty: 0, ...body })).status).toBe(400);
    }
    const { body: quiz } = await agent.post('/api/learning/quizzes').send({ lessonId, difficulty: 0, count: 2 });
    const url = `/api/learning/quizzes/${quiz.attemptId}`;
    const [one, two] = quiz.questions;
    const answer = { questionId: one.id, optionId: one.options[0].id };

    expect((await other.post(`${url}/answers`).send(answer)).status).toBe(404);           // someone else's quiz
    expect((await other.post(`${url}/finish`)).status).toBe(404);
    expect((await agent.post(`${url}/answers`).send({ ...answer, optionId: two.options[0].id })).status).toBe(400);
    expect((await agent.post(`${url}/answers`).send(answer)).status).toBe(200);
    expect((await agent.post(`${url}/answers`).send(answer)).status).toBe(409);           // no second try
    expect((await agent.post(`${url}/finish`)).status).toBe(409);                         // not all answered
  });

  test('clicking many times at the same moment pays once', async () => {
    const agent = await learner('race');
    const { id } = agent.lessons[0];
    const results = await Promise.all(Array.from({ length: 6 }, () => agent.post(`/api/learning/lessons/${id}/task`).send({ code: 'print("Sara")' })));
    expect(results.map((r) => r.status)).toEqual(Array(6).fill(200));
    expect(results.map((r) => r.body.xp).sort((a, b) => b - a)).toEqual([20, 0, 0, 0, 0, 0]);
    expect(await xpOf(agent)).toBe(20);

    const { quiz, options } = await (async () => {
      const { body } = await agent.post('/api/learning/quizzes').send({ lessonId: id, difficulty: 0, count: 1 });
      const [rows] = await db.query('SELECT id FROM question_options WHERE question_id = ? AND is_correct', [body.questions[0].id]);
      return { quiz: body, options: rows };
    })();
    const answers = await Promise.all(Array.from({ length: 4 }, () =>
      agent.post(`/api/learning/quizzes/${quiz.attemptId}/answers`).send({ questionId: quiz.questions[0].id, optionId: options[0].id })));
    expect(answers.filter((r) => r.status === 200)).toHaveLength(1);
    const finishes = await Promise.all(Array.from({ length: 4 }, () => agent.post(`/api/learning/quizzes/${quiz.attemptId}/finish`)));
    expect(finishes.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
  });

  test('a wrong task solution and too much code', async () => {
    const agent = await learner('task');
    const url = `/api/learning/lessons/${agent.lessons[0].id}/task`;
    expect((await agent.post(url).send({ code: 'print("Hello, Everest!")' })).body.solved).toBe(false);
    expect((await agent.post(url).send({ code: 'x'.repeat(10001) })).status).toBe(400);
    expect((await agent.post(url).send({})).status).toBe(400);
    expect((await agent.post(`/api/learning/lessons/${agent.lessons[0].id}/complete`)).status).toBe(409); // has a quiz
  });

  test('reset removes lesson progress and its XP, not playground work', async () => {
    const agent = await learner('reset');
    await takeQuiz(agent, { lessonId: agent.lessons[0].id, difficulty: 0, count: 1 });
    const { body } = await agent.get('/api/playground/challenges');
    const greet = body.challenges.find((c) => c.language === 'Python' && c.title === 'Greet the user');
    await agent.post(`/api/playground/challenges/${greet.id}/submissions`).send({ code: 'x', outputs: await rightOutputs(greet.id) });
    expect((await agent.post('/api/learning/reset')).status).toBe(200);
    expect(await xpOf(agent)).toBe(20);
    expect((await agent.get('/api/learning/path')).body.units[0].lessons[0]).toMatchObject({ done: false, grade: null });
  });
});

async function rightOutputs(challengeId) {
  const [rows] = await db.query('SELECT id AS testId, expected_output AS output FROM test_cases WHERE challenge_id = ?', [challengeId]);
  return rows;
}

describe('playground', () => {
  test('hidden answers are not sent, and the server decides the result', async () => {
    const agent = await learner('coder');
    const { body } = await agent.get('/api/playground/challenges');
    expect(body.challenges).toHaveLength(10);
    body.challenges.flatMap((c) => c.tests).filter((t) => t.hidden).forEach((t) => expect(t.expected).toBeNull());

    const boss = body.challenges.find((c) => c.kind === 'boss_fight');
    const url = `/api/playground/challenges/${boss.id}/submissions`;
    const visibleOnly = boss.tests.map((t) => ({ testId: t.id, output: t.expected ?? '' }));
    const failed = await agent.post(url).send({ code: 'first try', outputs: visibleOnly });
    expect(failed.body).toMatchObject({ passed: false, xp: 0 });

    const outputs = await rightOutputs(boss.id);
    const solved = await agent.post(url).send({ code: 'second try', outputs });
    expect(solved.body).toMatchObject({ passed: true, xp: boss.xp });
    expect(solved.body.achievements.map((a) => a.title)).toContain('Boss slayer');
    expect((await agent.post(url).send({ code: 'third try', outputs })).body.xp).toBe(0);

    const after = (await agent.get('/api/playground/challenges')).body.challenges.find((c) => c.id === boss.id);
    expect(after).toMatchObject({ solved: true, lastCode: 'third try' });
    expect((await agent.post(url).send({ code: '' })).status).toBe(400);
    expect((await agent.post('/api/playground/challenges/999999999/submissions').send({ code: 'x', outputs: [] })).status).toBe(404);
  });
});

describe('the whole climb', () => {
  test('every step done gives the certificate', async () => {
    const agent = await learner('summit');
    const start = (await agent.get('/api/roadmap')).body;
    expect(start.stops).toHaveLength(11);
    expect(start.stops.map((s) => s.state).slice(0, 3)).toEqual(['current', 'available', 'locked']);

    // Everything except the last lesson is put in the database directly. The last one goes through the API.
    const last = agent.lessons.at(-1);
    await db.query(
      `INSERT INTO lesson_progress (user_id, lesson_id, best_grade, completed_at)
       SELECT ?, lesson_id, 80, CURRENT_TIMESTAMP FROM path_steps WHERE path_id = ? AND lesson_id IS NOT NULL AND lesson_id <> ?`,
      [agent.user.id, start.path.id, last.id]);
    await db.query(
      `INSERT INTO submissions (user_id, challenge_id, language_id, code, passed_tests, total_tests, passed)
       SELECT ?, s.challenge_id, 1, 'x', 1, 1, TRUE FROM path_steps s WHERE s.path_id = ? AND s.challenge_id IS NOT NULL`,
      [agent.user.id, start.path.id]);

    const { result } = await takeQuiz(agent, { lessonId: last.id, difficulty: 0, count: 1 });
    expect(result.pathFinished).toBe(true);
    expect(result.achievements.map((a) => a.title)).toContain('Summit reached');
    const end = (await agent.get('/api/roadmap')).body;
    expect(end.stops.every((s) => s.state === 'completed')).toBe(true);
    expect(end.certificate.issuedAt).toBeTruthy();
    expect(Math.abs(Date.now() - new Date(end.certificate.issuedAt))).toBeLessThan(120000); // the time zone is right
    expect((await agent.get('/api/progress')).body).toMatchObject({ recommended: null, steps: { percent: 100 } });
  });
});

test('daily goals belong to one user', async () => {
  const agent = await learner('goals');
  const other = await learner('goals2');
  const { goals } = (await agent.get('/api/progress/goals')).body;
  expect(goals.map((g) => g.text)).toEqual(['Study for 30 minutes', 'Finish 1 lesson', 'Pass 1 quiz']);
  expect((await other.put(`/api/progress/goals/${goals[0].id}`).send({ done: true })).status).toBe(404);
  expect((await agent.put(`/api/progress/goals/${goals[0].id}`).send({ done: true })).status).toBe(200);
  expect((await agent.put(`/api/progress/goals/${goals[0].id}`).send({ done: 'yes' })).status).toBe(400);
  expect((await agent.get('/api/progress/goals')).body.goals.map((g) => g.done)).toEqual([true, false, false]);
});

test('streaks count days in a row', async () => {
  const agent = await learner('streak');
  const { dayKey, daysFromNow } = require('../../src/services/date.service');
  const solve = () => agent.post(`/api/learning/lessons/${agent.lessons[0].id}/task`).send({ code: 'print("Sara")' });
  const streak = async () => (await agent.get('/api/progress')).body.streak;
  const setDay = (days, current) => db.query(
    'REPLACE INTO user_streaks (user_id, current_streak, longest_streak, last_activity_date) VALUES (?, ?, 6, ?)', [agent.user.id, current, dayKey(daysFromNow(-days))]);

  await setDay(1, 6);
  const { body } = await solve();
  expect(body.achievements.map((a) => a.title)).toContain('7-day streak');
  expect(await streak()).toEqual({ days: 7, longest: 7 });
  await solve();
  expect(await streak()).toEqual({ days: 7, longest: 7 });
  await setDay(2, 6);
  expect(await streak()).toEqual({ days: 0, longest: 6 });
  await solve();
  expect(await streak()).toEqual({ days: 1, longest: 6 });
});

test('the password and other accounts stay private', async () => {
  const agent = await learner('private');
  const bodies = await Promise.all(['/api/profile', '/api/progress', '/api/auth/me', '/api/learning/path'].map((u) => agent.get(u)));
  bodies.forEach((res) => expect(res.text).not.toMatch(/password|\$2b\$/i));
  expect(PASSWORD && emailFor('x')).toBeTruthy();
});
