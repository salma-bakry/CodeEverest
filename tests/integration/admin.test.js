const { app, db, request, RUN, emailFor, createUser, loginAs, cleanUp, PASSWORD } = require('./helpers');

const title = (name) => `ce-autotest-${RUN} ${name}`;
let admin, author, student;

beforeAll(async () => {
  [admin, author, student] = await Promise.all([
    loginAs('admin', 'administrator'), loginAs('author', 'content_author'), loginAs('student', 'student')]);
});

// Removes only the content this run created
afterAll(async () => {
  const mine = `ce-autotest-${RUN} %`;
  await db.query('DELETE FROM learning_paths WHERE title LIKE ?', [mine]);
  await db.query('DELETE FROM lessons WHERE title LIKE ?', [mine]);
  await db.query('DELETE FROM challenges WHERE title LIKE ?', [mine]);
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
    expect((await move(author, 'path', pathId, 'in_review')).body.errors).toHaveProperty('steps');

    const lessonBody = {
      title: title('lesson'), difficulty: 'beginner', summary: 'Short.', pathId, unit: 'Start', explanation: 'Use `cout`.',
      details: 'One.\n\nTwo.', exampleCode: 'int x = 1;', task: 'Make x.', taskChecks: 'int x = 2', minutes: 7,
    };
    const lesson = await author.post('/api/content/lesson').send(lessonBody);
    expect(lesson.status).toBe(201);
    const lessonId = lesson.body.id;
    const shown = await author.get(`/api/content/lesson/${lessonId}`);
    expect(shown.body).toMatchObject({ item: { unit: 'Start', minutes: 7, taskChecks: 'int x = 2' }, canEdit: true, canDelete: true, comment: null });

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
    expect(await status(author.put(`/api/content/lesson/${lessonId}`).send(lessonBody))).toBe(409);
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

    // Live content: the administrator may correct it, and it cannot be deleted
    expect((await admin.put(`/api/content/lesson/${lessonId}`).send({ ...lessonBody, explanation: '' })).body.errors).toHaveProperty('explanation');
    expect(await status(admin.put(`/api/content/lesson/${lessonId}`).send({ ...lessonBody, minutes: 9 }))).toBe(200);
    expect(await status(admin.delete(`/api/content/lesson/${lessonId}`))).toBe(409);
    expect(await status(move(admin, 'lesson', lessonId, 'draft'))).toBe(200);
    expect(await status(student.get(`/api/learning/lessons/${lessonId}`))).toBe(404);
    expect(await status(author.delete(`/api/content/lesson/${lessonId}`))).toBe(409);
  }, 120000);

  test('a draft that was never live can be deleted', async () => {
    const made = await author.post('/api/content/challenge').send({ title: title('draft'), language: 'Python', difficulty: 'easy', xp: 20 });
    expect(await status(author.delete(`/api/content/challenge/${made.body.id}`))).toBe(200);
    expect(await status(author.get(`/api/content/challenge/${made.body.id}`))).toBe(404);
  });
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
