// Helpers for tests that use the real database.
// Every account is named ce-autotest-<run>-<name>@example.com, and cleanUp() deletes
// only the rows that belong to the accounts this run created.
require('dotenv').config({ quiet: true });
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/db');
const { store } = require('../../src/config/session');
const adminUsers = require('../../src/models/admin_users.model');

const RUN = crypto.randomBytes(4).toString('hex');
const PASSWORD = 'autotest-password-1';
const userIds = new Set();

const emailFor = (name) => `ce-autotest-${RUN}-${name}@example.com`;

async function createUser(name, role = 'student') {
  const id = await adminUsers.create({
    fullName: `Autotest ${name}`,
    email: emailFor(name),
    passwordHash: await bcrypt.hash(PASSWORD, 4),
    roleId: await adminUsers.findRoleId(role),
  });
  userIds.add(id);
  return { id, email: emailFor(name) };
}

// Returns a browser-like client that is logged in as a new account
async function loginAs(name, role) {
  const user = await createUser(name, role);
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
  if (response.status !== 200) throw new Error(`Login failed: ${response.status} ${response.text}`);
  return Object.assign(agent, { user });
}

async function cleanUp() {
  const [rows] = await db.query('SELECT id FROM users WHERE email LIKE ?', [`ce-autotest-${RUN}-%`]);
  rows.forEach((row) => userIds.add(row.id));
  const ids = [...userIds];
  if (ids.length) {
    const tables = ['submissions', 'xp_log', 'user_streaks', 'certificates'];
    for (const table of tables) await db.query(`DELETE FROM ${table} WHERE user_id IN (?)`, [ids]);
    await db.query('DELETE FROM activity_log WHERE actor_id IN (?)', [ids]);
    await db.query('DELETE FROM content_reviews WHERE actor_id IN (?)', [ids]);
    await db.query('DELETE FROM content_changes WHERE author_id IN (?) OR decided_by IN (?)', [ids, ids]);
    await db.query('DELETE FROM report_exports WHERE requested_by IN (?)', [ids]);
    // Only the logins of this run: another test file may be using its own right now
    await db.query("DELETE FROM sessions WHERE JSON_EXTRACT(data, '$.user.id') IN (?)", [ids]);
    await db.query('DELETE FROM users WHERE id IN (?)', [ids]);
  }
  await db.query('DELETE FROM activity_log WHERE target LIKE ?', [`ce-autotest-${RUN}-%`]);
  await store.close();
  await db.end().catch(() => {}); // the session store may have closed the pool already
}

module.exports = { app, db, request, PASSWORD, RUN, emailFor, createUser, loginAs, cleanUp };
