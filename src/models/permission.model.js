const db = require('../db');
const { shortCache } = require('../services/short_cache.service');

const keysOfRole = shortCache();

// The permission keys of one role, for example ['create', 'paths', 'submit']
const findKeys = (roleName) => keysOfRole.through(roleName, async () => {
  const [rows] = await db.query(
    `SELECT p.perm_key AS permKey FROM role_permissions rp
     JOIN permissions p ON p.id = rp.permission_id
     JOIN roles r ON r.id = rp.role_id WHERE r.name = ?`,
    [roleName]
  );
  return rows.map((row) => row.permKey);
});

// [{ key, label, lockedForAdmin, roles: ['administrator', ...] }]
async function findAll() {
  const [rows] = await db.query(
    `SELECT p.perm_key AS permKey, p.label, p.locked_for_admin AS lockedForAdmin, r.name AS role
     FROM permissions p
     LEFT JOIN role_permissions rp ON rp.permission_id = p.id
     LEFT JOIN roles r ON r.id = rp.role_id
     ORDER BY p.id`
  );
  const permissions = new Map();
  rows.forEach((row) => {
    if (!permissions.has(row.permKey)) {
      permissions.set(row.permKey, { key: row.permKey, label: row.label, lockedForAdmin: Boolean(row.lockedForAdmin), roles: [] });
    }
    if (row.role) permissions.get(row.permKey).roles.push(row.role);
  });
  return [...permissions.values()];
}

// changes: [{ key, role, allowed }]. All of them are saved, or none.
async function saveChanges(changes) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    for (const { key, role, allowed } of changes) {
      const [[ids]] = await connection.query(
        `SELECT (SELECT id FROM roles WHERE name = ?) AS roleId,
                (SELECT id FROM permissions WHERE perm_key = ?) AS permissionId`, [role, key]);
      await connection.query(
        allowed
          ? 'INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)'
          : 'DELETE FROM role_permissions WHERE role_id = ? AND permission_id = ?',
        [ids.roleId, ids.permissionId]
      );
    }
    await connection.commit();
    keysOfRole.forgetWhere(() => true);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { findKeys, findAll, saveChanges };
