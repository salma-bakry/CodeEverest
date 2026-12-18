const db = require('../db');
const { forgetUser } = require('./auth.model');
const { escapeLike } = require('../services/search.service');

const SELECT_USER = `
  SELECT u.id, u.full_name AS fullName, u.email, r.name AS role,
         u.is_active AS isActive, u.created_at AS createdAt
  FROM users u
  JOIN roles r ON r.id = u.role_id`;

// role and isActive are optional filters
async function findPage({ search, role, isActive, limit, offset }) {
  const conditions = [];
  const searchParams = [];
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    conditions.push('(u.full_name LIKE ? OR u.email LIKE ?)');
    searchParams.push(pattern, pattern);
  }
  if (role) {
    conditions.push('r.name = ?');
    searchParams.push(role);
  }
  if (isActive !== undefined) {
    conditions.push('u.is_active = ?');
    searchParams.push(isActive);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [users] = await db.query(
    `${SELECT_USER} ${where} ORDER BY u.created_at DESC, u.id DESC LIMIT ? OFFSET ?`,
    [...searchParams, limit, offset]
  );
  const [[{ total }]] = await db.query(
    `SELECT COUNT(*) AS total FROM users u JOIN roles r ON r.id = u.role_id ${where}`,
    searchParams
  );
  return { users, total };
}

async function findById(id) {
  const [rows] = await db.query(`${SELECT_USER} WHERE u.id = ?`, [id]);
  return rows[0] ?? null;
}

async function findRoleId(roleName) {
  const [rows] = await db.query('SELECT id FROM roles WHERE name = ?', [roleName]);
  return rows[0]?.id ?? null;
}

// Only active accounts count: somebody must still be able to log in as administrator
async function countAdministrators() {
  const [[{ total }]] = await db.query(
    `SELECT COUNT(*) AS total FROM users u
     JOIN roles r ON r.id = u.role_id WHERE r.name = 'administrator' AND u.is_active`
  );
  return total;
}

async function create({ fullName, email, passwordHash, roleId }) {
  const [result] = await db.query(
    'INSERT INTO users (full_name, email, password_hash, role_id) VALUES (?, ?, ?, ?)',
    [fullName, email, passwordHash, roleId]
  );
  return result.insertId;
}

async function updateDetails(id, { fullName, email }) {
  await db.query('UPDATE users SET full_name = ?, email = ? WHERE id = ?', [fullName, email, id]);
  forgetUser(id);
}

async function updatePasswordHash(id, passwordHash) {
  await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id]);
}

// Logs the account out on every device
async function endSessions(id) {
  await db.query("DELETE FROM sessions WHERE JSON_EXTRACT(data, '$.user.id') = ?", [id]);
}

async function updateActive(id, isActive) {
  await db.query('UPDATE users SET is_active = ? WHERE id = ?', [isActive, id]);
  forgetUser(id);
}

async function updateRole(id, roleId) {
  await db.query('UPDATE users SET role_id = ? WHERE id = ?', [roleId, id]);
  forgetUser(id);
}

async function remove(id) {
  await db.query('DELETE FROM users WHERE id = ?', [id]);
  forgetUser(id);
}

module.exports = {
  findPage,
  findById,
  findRoleId,
  countAdministrators,
  create,
  updateDetails,
  updatePasswordHash,
  endSessions,
  updateActive,
  updateRole,
  remove,
};
