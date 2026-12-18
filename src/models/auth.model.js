const db = require('../db');
const { shortCache } = require('../services/short_cache.service');

const users = shortCache();

async function findByEmail(email) {
  const [rows] = await db.query(
    `SELECT u.id, u.full_name AS fullName, r.name AS role,
            u.password_hash AS passwordHash, u.is_active AS isActive
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.email = ?`,
    [email]
  );
  return rows[0] ?? null;
}

// { id, fullName, role } or null when the account is missing or deactivated
const findActiveById = (id) => users.through(id, async () => {
  const [rows] = await db.query(
    `SELECT u.id, u.full_name AS fullName, r.name AS role
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.id = ? AND u.is_active`,
    [id]
  );
  return rows[0] ?? null;
});

// Call this after an account was changed
const forgetUser = (id) => users.forget(id);

async function hasLearnerProfile(userId) {
  const [rows] = await db.query('SELECT 1 FROM learner_profiles WHERE user_id = ?', [userId]);
  return rows.length > 0;
}

module.exports = { findByEmail, findActiveById, forgetUser, hasLearnerProfile };
