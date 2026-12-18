const { app, db, request, RUN, emailFor, createUser, loginAs, cleanUp, PASSWORD } = require('./helpers');

const title = (name) => `ce-autotest-${RUN} ${name}`;
// Only for tests, so no real student gets a path that is published here
const LANGUAGE = `autotest ${RUN}`;
let admin, author, student;

beforeAll(async () => {
  [admin, author, student] = await Promise.all([
    loginAs('admin', 'administrator'), loginAs('author', 'content_author'), loginAs('student', 'student')]);
});

// Removes only the content this run created
afterAll(async () => {
  const mine = `ce-autotest-${RUN} %`;
  await db.query('DELETE FROM learning_paths WHERE title LIKE ?', [mine]);
  await db.query('DELETE FROM quizzes WHERE title LIKE ?', [mine]);
  await db.query('DELETE FROM lessons WHERE title LIKE ?', [mine]);
  await db.query('DELETE FROM challenges WHERE title LIKE ?', [mine]);
  await db.query('DELETE FROM learner_profiles WHERE user_id = ?', [student.user.id]);
  await db.query('DELETE FROM programming_languages WHERE name = ?', [LANGUAGE]);
  await db.query('DELETE FROM content_changes WHERE title LIKE ?', [mine]);
  await db.query('DELETE FROM content_reviews WHERE title LIKE ?', [mine]);
  await db.query('DELETE FROM activity_log WHERE target LIKE ?', [mine]);
  await cleanUp();
});

const status = async (call) => (await call).status;
const move = (agent, type, id, to, comment) => agent.put(`/api/content/${type}/${id}/status`).send({ status: to, comment });
const questions = Array.from({ length: 5 }, (_, i) => ({ topic: 'Basics', difficulty: 0, text: `Question ${i}?`, options: ['a', 'b', 'c'], correct: 1, explanation: 'b' }));

describe('who may do what', () => {
  test('admin and content addresses check the role', async () => {
    const adminUrls = ['users', 'stats', 'dashboard', 'activity', 'permissions', 'reports', 'reports/export.csv'].map((u) => `/api/admin/${u}`);
    const contentUrls = ['overview', 'items', 'decisions', 'options', 'lesson'].map((u) => `/api/content/${u}`);
    await Promise.all(adminUrls.map(async (url) => {
      const all = await Promise.all([status(request(app).get(url)), status(student.get(url)), status(author.get(url)), status(admin.get(url))]);
      expect([url, all]).toEqual([url, [401, 403, 403, 200]]);
    }));
    await Promise.all(contentUrls.map(async (url) => {
      const all = await Promise.all([status(request(app).get(url)), status(student.get(url)), status(author.get(url)), status(admin.get(url))]);
      expect([url, all]).toEqual([url, [401, 403, 200, 200]]);
    }));
    expect(await status(student.post('/api/content/lesson').send({ title: title('x') }))).toBe(403);
    expect(await status(author.get('/api/content/users'))).toBe(404);
  });

  test('locked permissions cannot be changed', async () => {
    const put = (change) => status(admin.put('/api/admin/permissions').send({ changes: [change] }));
    expect(await put({ key: 'manage-roles', role: 'administrator', allowed: false })).toBe(400);
    expect(await put({ key: 'publish', role: 'content_author', allowed: true })).toBe(400);
    expect(await put({ key: 'create', role: 'student', allowed: true })).toBe(400);
    expect(await status(admin.put('/api/admin/permissions').send({}))).toBe(400);
    // Saving the value it already has changes nothing for anyone else
    expect(await put({ key: 'create', role: 'administrator', allowed: true })).toBe(200);
    const { body } = await admin.get('/api/admin/permissions');
    expect(body.permissions).toHaveLength(10);
    expect((await admin.get('/api/auth/me')).body.permissions).toHaveLength(10);
  });
});

describe('accounts', () => {
  test('create, find, edit, reset the password, deactivate and delete', async () => {
    const created = await admin.post('/api/admin/users').send({ fullName: 'Autotest made', email: emailFor('made'), password: PASSWORD, role: 'content_author' });
    expect(created.status).toBe(201);
    const { id } = created.body;

    const found = await admin.get('/api/admin/users').query({ search: emailFor('made'), role: 'content_author', status: 'active' });
    expect(found.body.users).toMatchObject([{ id, role: 'content_author', isActive: true }]);
    expect((await admin.get('/api/admin/users').query({ search: emailFor('made'), status: 'inactive' })).body.users).toEqual([]);

    const made = request.agent(app);
    const login = (password) => made.post('/api/auth/login').send({ email: emailFor('made'), password });
    expect(await status(login(PASSWORD))).toBe(200);
    expect(await status(admin.post(`/api/admin/users/${id}/reset-password`).send({ password: 'another-password' }))).toBe(200);
    expect(await status(made.get('/api/auth/me'))).toBe(401);
    expect(await status(login('another-password'))).toBe(200);

    expect(await status(admin.put(`/api/admin/users/${id}/role`).send({ role: 'student' }))).toBe(200);
    expect(await status(made.get('/api/content/items'))).toBe(403);
    expect(await status(admin.put(`/api/admin/users/${id}/status`).send({ isActive: false }))).toBe(200);
    expect(await status(made.get('/api/auth/me'))).toBe(401);
    expect(await status(admin.delete(`/api/admin/users/${id}`))).toBe(200);
    expect(await status(admin.delete(`/api/admin/users/${admin.user.id}`))).toBe(403);

    const log = await admin.get('/api/admin/activity').query({ search: emailFor('made'), category: 'Access' });
    expect(log.body.events.map((e) => e.action)).toEqual(
      expect.arrayContaining(['Created account', 'Reset password', 'Changed role', 'Deactivated account', 'Deleted account']));
  });

  test('an account with learning results is kept', async () => {
    const { id } = await createUser('learned');
    await db.query("INSERT INTO xp_log (user_id, amount, source_type) VALUES (?, 5, 'lesson')", [id]);
    expect(await status(admin.delete(`/api/admin/users/${id}`))).toBe(409);
  });
});

describe('from draft to student', () => {
  test('a path, lesson, quiz and challenge are written, reviewed and published', async () => {
    const path = await author.post('/api/content/path').send({ title: title('path'), language: 'C++', difficulty: 'advanced', summary: 'Test path.' });
    expect(path.status).toBe(201);
    const pathId = path.body.id;

    const lessonBody = {
      title: title('lesson'), difficulty: 'beginner', summary: 'Short.', pathId, unit: 'Start', explanation: 'Use `cout`.',
      details: 'One.\n\nTwo.', exampleCode: 'int x = 1;', task: 'Make x.', taskChecks: 'int x = 2', minutes: 7,
    };
    const lesson = await author.post('/api/content/lesson').send(lessonBody);
    expect(lesson.status).toBe(201);
    const lessonId = lesson.body.id;
    const shown = await author.get(`/api/content/lesson/${lessonId}`);
    expect(shown.body).toMatchObject({ item: { unit: 'Start', minutes: 7, taskChecks: 'int x = 2' }, editMode: 'now', deleteMode: 'now', change: null, comment: null });

    const quizBody = { title: title('quiz'), difficulty: 'beginner', summary: 'Short.', lessonId, questions };
    const quiz = await author.post('/api/content/quiz').send(quizBody);
    expect(quiz.status).toBe(201);
    const quizId = quiz.body.id;
    expect((await author.post('/api/content/quiz').send(quizBody)).body.errors).toHaveProperty('lessonId');

    // Questions that stay keep their id. One is removed and one is added.
    const before = (await author.get(`/api/content/quiz/${quizId}`)).body.item;
    const changed = [{ ...before.questions[2], text: 'Changed?', options: ['x', 'y'], correct: 0 }, ...before.questions.slice(3), questions[0], questions[1], { ...questions[0], text: 'New?' }];
    expect(await status(author.put(`/api/content/quiz/${quizId}`).send({ ...quizBody, questions: changed }))).toBe(200);
    const after = (await author.get(`/api/content/quiz/${quizId}`)).body.item;
    expect(after.questions.map((q) => q.text)).toEqual(changed.map((q) => q.text));
    expect(after.questions[0]).toMatchObject({ id: before.questions[2].id, options: ['x', 'y'], correct: 0 });

    const challenge = await author.post('/api/content/boss_fight').send({
      title: title('boss'), language: 'C++', difficulty: 'hard', instructions: 'Write it.', xp: 60,
      hints: ['Try.'], tests: [{ input: 'f(1)', expected: '1' }, { input: 'f(2)', expected: '2', hidden: true }],
    });
    expect(challenge.status).toBe(201);
    const bossId = challenge.body.id;

    // The lesson is already a step. The order can be changed, but only with steps that fit.
    const steps = [{ type: 'lesson', id: lessonId, milestone: true }, { type: 'quiz', id: quizId }, { type: 'boss_fight', id: bossId, milestone: true }];
    expect((await author.get(`/api/content/path/${pathId}`)).body.item.steps).toMatchObject([{ type: 'lesson', id: lessonId }]);
    expect(await status(author.put(`/api/content/path/${pathId}/steps`).send({ steps }))).toBe(200);
    expect(await status(author.put(`/api/content/path/${pathId}/steps`).send({ steps: [{ type: 'lesson', id: 1 }] }))).toBe(400);
    expect((await author.get(`/api/content/path/${pathId}`)).body.item.steps.map((s) => [s.type, s.milestone])).toEqual([['lesson', true], ['quiz', false], ['boss_fight', true]]);

    // Review: sent back with a comment, changed, sent again, published
    expect(await status(move(author, 'lesson', lessonId, 'published'))).toBe(409);
    expect(await status(move(author, 'lesson', lessonId, 'in_review'))).toBe(200);
    expect(await status(author.put(`/api/content/lesson/${lessonId}`).send(lessonBody))).toBe(200); // stays in review
    expect((await author.get(`/api/content/lesson/${lessonId}`)).body.item.status).toBe('in_review');
    expect(await status(move(author, 'lesson', lessonId, 'published'))).toBe(403);
    expect((await move(admin, 'lesson', lessonId, 'draft')).body.errors).toHaveProperty('comment');
    expect(await status(move(admin, 'lesson', lessonId, 'draft', 'Add an example.'))).toBe(200);
    const list = (await author.get('/api/content/items')).body.items;
    expect(list.find((i) => i.type === 'lesson' && i.id === lessonId)).toMatchObject({ sentBack: true, comment: 'Add an example.', author: 'Autotest author' });
    expect((await author.get(`/api/content/lesson/${lessonId}`)).body.comment).toBe('Add an example.');

    for (const [type, id] of [['lesson', lessonId], ['quiz', quizId], ['boss_fight', bossId], ['path', pathId]]) {
      expect([type, await status(move(author, type, id, 'in_review'))]).toEqual([type, 200]);
    }
    const clicks = await Promise.all([1, 2].map(() => status(move(admin, 'lesson', lessonId, 'published'))));
    expect(clicks.sort()).toEqual([200, 409]);
    for (const [type, id] of [['quiz', quizId], ['boss_fight', bossId]]) {
      expect(await status(move(admin, type, id, 'published'))).toBe(200);
    }
    expect((await admin.get('/api/content/decisions')).body.decisions.some((d) => d.title === title('lesson') && d.toStatus === 'published')).toBe(true);

    // The path itself is not published, because real C++ students would get it. A learner is put on it directly.
    const [[language]] = await db.query("SELECT id FROM programming_languages WHERE name = 'C++'");
    await db.query("INSERT INTO learner_profiles (user_id, level, language_id, path_id) VALUES (?, 'advanced', ?, NULL)", [student.user.id, language.id]);
    const opened = await student.get(`/api/learning/lessons/${lessonId}`);
    expect(opened.body.lesson).toMatchObject({ title: title('lesson'), details: ['One.', 'Two.'], hasTaskCheck: true, hasQuiz: true });
    expect((await student.post(`/api/learning/lessons/${lessonId}/task`).send({ code: 'int x=2;' })).body.solved).toBe(true);

    // Live content: the administrator may correct it
    expect((await admin.put(`/api/content/lesson/${lessonId}`).send({ ...lessonBody, explanation: '' })).body.errors).toHaveProperty('explanation');
    expect(await status(admin.put(`/api/content/lesson/${lessonId}`).send({ ...lessonBody, minutes: 9 }))).toBe(200);
    expect(await status(move(admin, 'lesson', lessonId, 'draft'))).toBe(200);
    expect(await status(student.get(`/api/learning/lessons/${lessonId}`))).toBe(404);
    expect((await author.get(`/api/content/lesson/${lessonId}`)).body.deleteMode).toBe('approval'); // students saw it before
  }, 120000);

  test('a draft that was never live can be deleted', async () => {
    const made = await author.post('/api/content/challenge').send({ title: title('draft'), language: 'Python', difficulty: 'easy', xp: 20 });
    expect(await status(author.delete(`/api/content/challenge/${made.body.id}`))).toBe(200);
    expect(await status(author.get(`/api/content/challenge/${made.body.id}`))).toBe(404);
  });
});

describe('authors change live content', () => {
  const url = (type, id) => `/api/content/${type}/${id}`;
  const open = async (agent, type, id) => (await agent.get(url(type, id))).body;
  const inList = async (type, id) => (await admin.get('/api/content/items')).body.items.find((i) => i.type === type && i.id === id);
  const decide = (agent, change, decision, comment) =>
    agent.put(`/api/content/changes/${change.id}`).send({ decision, version: change.version, comment });
  const publish = async (type, id) => {
    expect([type, await status(move(author, type, id, 'in_review'))]).toEqual([type, 200]);
    expect([type, await status(move(admin, type, id, 'published'))]).toEqual([type, 200]);
  };
  const lessonBody = (name, pathId, more = {}) => ({
    title: title(name), difficulty: 'beginner', summary: 'Old summary.', pathId, unit: 'Start', explanation: 'Text.', details: '',
    exampleCode: '', task: 'Make x.', taskChecks: 'x = 1', minutes: 5, ...more });
  let pathId, lessonId, quizId, bossId;

  beforeAll(async () => {
    // The id is given, because the automatic numbers of TiDB are too large for this column
    await db.query('INSERT INTO programming_languages (id, name) VALUES (?, ?)', [100 + (parseInt(RUN, 16) % 150), LANGUAGE]);
    const make = async (type, body) => {
      const res = await author.post(`/api/content/${type}`).send(body);
      if (res.status !== 201) throw new Error(res.text);
      return res.body.id;
    };
    pathId = await make('path', { title: title('live path'), language: LANGUAGE, difficulty: 'beginner', summary: 'Live.' });

    // An empty path can wait for review, but it cannot go live
    expect(await status(move(author, 'path', pathId, 'in_review'))).toBe(200);
    expect((await inList('path', pathId)).canPublish).toBe(false);
    expect((await move(admin, 'path', pathId, 'published')).body.errors.steps).toBe('Publish at least one lesson of this path first.');

    lessonId = await make('lesson', lessonBody('live lesson', pathId));
    expect(await status(move(admin, 'path', pathId, 'published'))).toBe(400); // the lesson is only a draft
    await publish('lesson', lessonId);
    expect(await status(move(admin, 'path', pathId, 'published'))).toBe(200);
    quizId = await make('quiz', { title: title('live quiz'), difficulty: 'beginner', summary: 'Short.', lessonId, questions });
    await publish('quiz', quizId);
    bossId = await make('boss_fight', {
      title: title('live boss'), language: LANGUAGE, difficulty: 'hard', instructions: 'Write it.', xp: 60, hints: [], tests: [{ input: 'f(1)', expected: '1' }] });
    await publish('boss_fight', bossId);
    await db.query(
      `REPLACE INTO learner_profiles (user_id, level, language_id, path_id)
       SELECT ?, 'beginner', id, ? FROM programming_languages WHERE name = ?`, [student.user.id, pathId, LANGUAGE]);
  }, 120000);

  test('an edit waits, is sent back, is corrected and goes live', async () => {
    const seen = async () => (await student.get(`/api/learning/lessons/${lessonId}`)).body.lesson.title;
    const edit = (more) => author.put(url('lesson', lessonId)).send(lessonBody('live lesson', pathId, more));
    expect(await status(edit({}))).toBe(400);                           // nothing is different
    expect((await edit({ explanation: '' })).body.errors).toHaveProperty('explanation');
    expect((await edit({ title: title('new title') })).status).toBe(202);
    expect(await seen()).toBe(title('live lesson'));

    const shown = await open(admin, 'lesson', lessonId);
    expect(shown).toMatchObject({ item: { title: title('live lesson') }, editMode: null, deleteMode: null });
    expect(shown.change).toMatchObject({ action: 'edit', state: 'pending', author: 'Autotest author', item: { title: title('new title'), taskChecks: 'x = 1' } });
    expect((await inList('lesson', lessonId)).change).toMatchObject({ action: 'edit', state: 'pending' });
    expect((await admin.get('/api/content/overview')).body.changesWaiting).toBeGreaterThan(0);

    // The administrator decides first. Authors cannot decide.
    expect(await status(admin.put(url('lesson', lessonId)).send(lessonBody('x', pathId)))).toBe(409);
    expect(await status(admin.delete(url('lesson', lessonId)))).toBe(409);
    expect(await status(move(admin, 'lesson', lessonId, 'draft'))).toBe(409);
    expect(await status(decide(author, shown.change, 'approved'))).toBe(403);
    expect(await status(decide(student, shown.change, 'approved'))).toBe(403);
    expect((await decide(admin, shown.change, 'sent_back')).body.errors).toHaveProperty('comment');
    expect(await status(decide(admin, shown.change, 'sent_back', 'Shorter, please.'))).toBe(200);
    expect((await open(author, 'lesson', lessonId)).change).toMatchObject({ state: 'sent_back', comment: 'Shorter, please.' });
    expect(await status(decide(admin, shown.change, 'approved'))).toBe(409);

    // Sent again. An approval of the version that was read before does not count.
    expect((await edit({ title: title('second') })).status).toBe(202);
    const old = (await open(admin, 'lesson', lessonId)).change;
    expect((await edit({ title: title('third') })).status).toBe(202);
    expect(await status(decide(admin, old, 'approved'))).toBe(409);
    const { change } = await open(admin, 'lesson', lessonId);
    const clicks = await Promise.all([1, 2].map(() => status(decide(admin, change, 'approved'))));
    expect(clicks.filter((code) => code === 200)).toHaveLength(1);
    expect(await seen()).toBe(title('third'));
    expect((await open(author, 'lesson', lessonId)).change).toBeNull();
    expect((await admin.get('/api/content/decisions')).body.decisions).toEqual(
      expect.arrayContaining([expect.objectContaining({ type: 'lesson', id: lessonId, action: 'edit', state: 'approved' })]));
  }, 120000);

  test('the order of a live path waits, and a request can be withdrawn', async () => {
    const before = (await open(author, 'path', pathId)).item.steps.map(({ type, id, milestone }) => ({ type, id, milestone }));
    const withBoss = [{ type: 'boss_fight', id: bossId, milestone: true }, ...before.filter((s) => s.type !== 'boss_fight')];
    const send = (steps) => author.put(`${url('path', pathId)}/steps`).send({ steps });
    expect((await send([{ type: 'boss_fight', id: bossId }])).body.errors).toHaveProperty('steps'); // no lesson left
    expect((await send(withBoss)).status).toBe(202);
    expect((await author.put(url('path', pathId)).send({ title: title('live path 2'), language: LANGUAGE, difficulty: 'beginner', summary: 'Live.' })).status).toBe(202);
    expect((await open(admin, 'path', pathId)).item.steps.map((s) => s.id)).toEqual(before.map((s) => s.id));
    const { change } = await open(admin, 'path', pathId);
    expect(change.item.title).toBe(title('live path 2'));                // one request holds both changes
    expect(change.item.steps[0]).toMatchObject({ type: 'boss_fight', title: title('live boss'), milestone: true });

    expect(await status(author.delete(`/api/content/changes/${change.id}`))).toBe(200);
    expect((await open(author, 'path', pathId)).change).toBeNull();
    expect((await send(withBoss)).status).toBe(202);
    expect(await status(decide(admin, (await open(admin, 'path', pathId)).change, 'approved'))).toBe(200);
    expect((await open(author, 'path', pathId)).item.steps[0]).toMatchObject({ type: 'boss_fight', id: bossId, milestone: true });
  }, 120000);

  test('deleting: results of students stay, everything else is removed', async () => {
    const [{ body: quiz }] = [await student.post('/api/learning/quizzes').send({ lessonId, difficulty: 0, count: 1 })];
    const [[right]] = await db.query('SELECT id FROM question_options WHERE question_id = ? AND is_correct', [quiz.questions[0].id]);
    await student.post(`/api/learning/quizzes/${quiz.attemptId}/answers`).send({ questionId: quiz.questions[0].id, optionId: right.id });
    expect((await student.post(`/api/learning/quizzes/${quiz.attemptId}/finish`)).body).toMatchObject({ score: 100, pathFinished: expect.any(Boolean) });
    const xp = (await student.get('/api/auth/me')).body.xp;

    expect(await status(author.delete(url('lesson', lessonId)))).toBe(202);
    expect(await status(student.get(`/api/learning/lessons/${lessonId}`))).toBe(200);
    expect(await status(author.delete(url('lesson', lessonId)))).toBe(409);      // already asked
    expect(await status(author.put(url('lesson', lessonId)).send(lessonBody('x', pathId)))).toBe(409);
    expect(await status(decide(admin, (await open(admin, 'lesson', lessonId)).change, 'approved'))).toBe(200);

    expect(await status(student.get(`/api/learning/lessons/${lessonId}`))).toBe(404);
    expect(await status(admin.get(url('lesson', lessonId)))).toBe(404);
    expect(await status(admin.get(url('quiz', quizId)))).toBe(404);              // the quiz of the lesson goes too
    expect(await inList('lesson', lessonId)).toBeUndefined();
    expect((await student.get('/api/auth/me')).body.xp).toBe(xp);
    const [[kept]] = await db.query('SELECT best_grade AS grade FROM lesson_progress WHERE user_id = ? AND lesson_id = ?', [student.user.id, lessonId]);
    expect(kept.grade).toBe(100);

    // Nobody has solved the Boss Fight, so it is removed completely. Administrators need no approval.
    expect(await status(admin.delete(url('boss_fight', bossId)))).toBe(200);
    expect((await db.query('SELECT id FROM challenges WHERE id = ?', [bossId]))[0]).toEqual([]);
    expect((await open(admin, 'path', pathId)).item.steps).toEqual([]);

    // The path has a learner, so it is only hidden
    expect(await status(admin.delete(url('path', pathId)))).toBe(200);
    expect(await inList('path', pathId)).toBeUndefined();
    expect((await student.get('/api/learning/path')).body.path).toBeNull();
    expect((await db.query('SELECT id FROM learning_paths WHERE id = ?', [pathId]))[0]).toHaveLength(1);
  }, 120000);

  test('content in review can be deleted at once, live content without results is removed after approval', async () => {
    const body = { title: title('challenge'), language: LANGUAGE, difficulty: 'easy', xp: 20, instructions: 'Write it.', tests: [{ input: 'f(1)', expected: '1' }] };
    const one = (await author.post('/api/content/challenge').send(body)).body.id;
    expect(await status(move(author, 'challenge', one, 'in_review'))).toBe(200);
    expect(await status(author.delete(url('challenge', one)))).toBe(200);
    const two = (await author.post('/api/content/challenge').send(body)).body.id;
    await publish('challenge', two);
    expect(await status(author.delete(url('challenge', two)))).toBe(202);
    expect(await status(decide(admin, (await open(admin, 'challenge', two)).change, 'approved'))).toBe(200);
    expect((await db.query('SELECT id FROM challenges WHERE id IN (?)', [[one, two]]))[0]).toEqual([]);
  }, 60000);
});

describe('dashboard and reports', () => {
  test('the dashboard has seven days and real totals', async () => {
    const { body } = await admin.get('/api/admin/dashboard?days=30');
    expect(body.activeDays).toHaveLength(7);
    expect(body.totalUsers).toBeGreaterThan(2);
    expect(body.paths.map((p) => p.title)).toContain('Python Fundamentals');
    expect(await status(admin.get('/api/admin/dashboard?days=5'))).toBe(400);
  });

  test('every report is saved and can be downloaded as CSV', async () => {
    for (const type of ['progress', 'quiz', 'content', 'users', 'activity']) {
      const made = await admin.post('/api/admin/reports').send({ type, period: '7' });
      expect([type, made.status]).toEqual([type, 201]);
      const file = await admin.get(`/api/admin/reports/${made.body.id}/download`);
      expect([type, file.status, file.headers['content-type']]).toEqual([type, 200, 'text/csv; charset=utf-8']);
      expect(file.headers['content-disposition']).toMatch(`${type}-report`);
      if (type === 'users') expect(file.text).toMatch(emailFor('admin'));
    }
    expect(await status(admin.post('/api/admin/reports').send({ type: 'secrets', period: '7' }))).toBe(400);
    expect((await admin.get('/api/admin/reports')).body.exports[0]).toMatchObject({ requestedBy: 'Autotest admin', period: '7' });
  });
});
