const { app, db, request, PASSWORD, emailFor, createUser, loginAs, cleanUp } = require('./helpers');
const adminUsers = require('../../src/models/admin_users.model');

afterAll(cleanUp);

describe('register', () => {
  test('creates a student, logs in and sends them to onboarding', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/register')
      .send({ fullName: 'Autotest New', email: emailFor('new').toUpperCase(), password: PASSWORD, role: 'administrator' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('student'); // the role from the browser is ignored
    expect(res.body.home).toBe('/pages/onboarding.html');
    expect(res.text).not.toMatch(/password/i);

    const me = await agent.get('/api/auth/me');
    expect(me.body.user.fullName).toBe('Autotest New');
    const [[row]] = await db.query('SELECT email, password_hash AS hash FROM users WHERE id = ?', [me.body.user.id]);
    expect(row.email).toBe(emailFor('new'));
    expect(row.hash).toMatch(/^\$2b\$/);
  });

  test('refuses bad input and an email that is taken', async () => {
    const bad = await request(app).post('/api/auth/register').send({ fullName: 'A', email: 'x', password: 'short' });
    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body.errors).sort()).toEqual(['email', 'fullName', 'password']);
    const long = await request(app).post('/api/auth/register').send({ fullName: 'Autotest Long', email: emailFor('long'), password: 'x'.repeat(73) });
    expect(long.body.errors.password).toMatch(/too long/);
    const { email } = await createUser('taken');
    const taken = await request(app).post('/api/auth/register').send({ fullName: 'Autotest Two', email, password: PASSWORD });
    expect(taken.status).toBe(409);
  });
});

describe('login', () => {
  test('gives the same answer for a wrong password and an unknown email', async () => {
    const { email } = await createUser('wrong');
    const wrong = await request(app).post('/api/auth/login').send({ email, password: 'not-the-password' });
    const unknown = await request(app).post('/api/auth/login').send({ email: emailFor('nobody'), password: 'x' });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toEqual(unknown.body);
  });

  test('does not accept objects instead of text', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { a: 1 }, password: { b: 2 } });
    expect(res.status).toBe(401);
  });

  test('stops after 10 wrong passwords', async () => {
    const { email } = await createUser('limit');
    const send = (password) => request(app).post('/api/auth/login').send({ email, password });
    for (let i = 0; i < 10; i++) expect((await send('wrong-password')).status).toBe(401);
    expect((await send(PASSWORD)).status).toBe(429);
  });

  test('changes the session id and "keep me logged in" lasts 30 days', async () => {
    const { email } = await createUser('session');
    const agent = request.agent(app);
    const cookie = (res) => res.headers['set-cookie'][0];
    const first = cookie(await agent.post('/api/auth/login').send({ email, password: PASSWORD }));
    const second = cookie(await agent.post('/api/auth/login').send({ email, password: PASSWORD, remember: true }));
    expect(first.split(';')[0]).not.toBe(second.split(';')[0]);
    expect(first).toMatch(/HttpOnly/);
    expect(first).toMatch(/SameSite=Lax/);
    const days = (text) => (new Date(text.match(/Expires=([^;]+)/)[1]) - Date.now()) / 864e5;
    expect(days(first)).toBeLessThan(0.6);
    expect(days(second)).toBeGreaterThan(29);
  });
});

describe('a logged-in session', () => {
  test('logout ends it on the server', async () => {
    const agent = await loginAs('logout');
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    expect((await agent.post('/api/auth/logout')).status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  test('a deactivated account is logged out at once and cannot log in', async () => {
    const agent = await loginAs('inactive');
    await adminUsers.updateActive(agent.user.id, false);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    const again = await agent.post('/api/auth/login').send({ email: agent.user.email, password: PASSWORD });
    expect(again.status).toBe(403);
  });

  test('a changed role works at once', async () => {
    const agent = await loginAs('demoted', 'administrator');
    expect((await agent.get('/api/admin/stats')).status).toBe(200);
    await adminUsers.updateRole(agent.user.id, await adminUsers.findRoleId('student'));
    expect((await agent.get('/api/admin/stats')).status).toBe(403);
  });

  test('a tab that still shows another account cannot change anything', async () => {
    const agent = await loginAs('tab-one');
    const second = await createUser('tab-two');
    const before = (await agent.get('/api/auth/me')).headers['x-account'];
    expect(before).toBe(String(agent.user.id));
    await agent.post('/api/auth/login').send({ email: second.email, password: PASSWORD });
    const res = await agent.get('/api/auth/me').set('X-Account', before);
    expect(res.status).toBe(409);
    expect(res.body.otherAccount).toEqual({ fullName: 'Autotest tab-two', role: 'student' });
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });

  test('requests from another website are refused', async () => {
    const agent = await loginAs('origin');
    const res = await agent.post('/api/auth/logout').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });
});

describe('pages', () => {
  test('visitors are sent to the login page, whatever the spelling', async () => {
    for (const url of ['/pages/dashboard.html', '/pages/Dashboard.html', '/pages/%64ashboard.html', '/pages//dashboard.html', '/Pages/dashboard.html', '//pages/dashboard.html', '/pages/%2e/reports.html', '/css/../pages/reports.html', '/css/%2e%2e/pages/reports.html', '/pages/dashboard.html.', '/pages/x%5c..%5creports.html']) {
      const res = await request(app).get(url);
      expect([url, res.status === 200 && res.text.includes('<main')]).toEqual([url, false]);
    }
    expect((await request(app).get('/pages/dashboard.html')).headers.location).toBe('/pages/login.html');
  });

  test('public pages stay open', async () => {
    for (const url of ['/', '/pages/login.html', '/pages/signup.html', '/pages/legal.html', '/css/global.css']) {
      expect([url, (await request(app).get(url)).status]).toEqual([url, 200]);
    }
  });

  test('students cannot open admin pages', async () => {
    const agent = await loginAs('pages');
    expect((await agent.get('/pages/dashboard.html')).status).toBe(200);
    expect((await agent.get('/pages/reports.html')).headers.location).toBe('/pages/dashboard.html');
  });
});

test('unknown API addresses and broken JSON answer with JSON', async () => {
  expect((await request(app).get('/api/nothing')).body).toEqual({ message: 'Not found.' });
  const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
  expect(res.status).toBe(400);
  expect(res.body.message).toMatch(/JSON/);
});
