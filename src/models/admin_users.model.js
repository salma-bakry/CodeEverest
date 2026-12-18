const db = require('../db');

const SELECT_USER = `
  SELECT u.id, u.full_name AS fullName, u.email, r.name AS role,
         u.is_active AS isActive, u.created_at AS createdAt
  FROM users u
  JOIN roles r ON r.id = u.role_id`;

// Escapes % and _ so a search for "50%" matches that text only
function escapeLike(text) {
  return text.replace(/[\\%_]/g, '\\$&');
}

async function findPage({ search, limit, offset }) {
  const hasSearch = search.length > 0;
  const where = hasSearch ? 'WHERE u.full_name LIKE ? OR u.email LIKE ?' : '';
  const pattern = `%${escapeLike(search)}%`;
  const searchParams = hasSearch ? [pattern, pattern] : [];

  const [users] = await db.query(
    `${SELECT_USER} ${where} ORDER BY u.created_at DESC, u.id DESC LIMIT ? OFFSET ?`,
    [...searchParams, limit, offset]
  );
  const [[{ total }]] = await db.query(
    `SELECT COUNT(*) AS total FROM users u ${where}`,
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

async function countAdministrators() {
  const [[{ total }]] = await db.query(
    `SELECT COUNT(*) AS total FROM users u
     JOIN roles r ON r.id = u.role_id WHERE r.name = 'administrator'`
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
}

async function updatePasswordHash(id, passwordHash) {
  await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id]);
}

async function updateActive(id, isActive) {
  await db.query('UPDATE users SET is_active = ? WHERE id = ?', [isActive, id]);
}

async function updateRole(id, roleId) {
  await db.query('UPDATE users SET role_id = ? WHERE id = ?', [roleId, id]);
}

async function remove(id) {
  await db.query('DELETE FROM users WHERE id = ?', [id]);
}

module.exports = {
  findPage,
  findById,
  findRoleId,
  countAdministrators,
  create,
  updateDetails,
  updatePasswordHash,
  updateActive,
  updateRole,
  remove,
};
