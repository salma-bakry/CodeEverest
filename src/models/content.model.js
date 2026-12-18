const db = require('../db');

// The table name comes only from CONTENT_TYPES (never from the URL directly),
// so it is safe to put into the SQL text. Values always use "?" placeholders.

async function tableExists(tableName) {
  const [[{ total }]] = await db.query(
    `SELECT COUNT(*) AS total FROM information_schema.tables
     WHERE table_schema = DATABASE() AND table_name = ?`,
    [tableName]
  );
  return total > 0;
}

async function countByStatus(tableName) {
  const [rows] = await db.query(
    `SELECT status, COUNT(*) AS total FROM ${tableName} GROUP BY status`
  );
  return rows;
}

async function findByStatus(tableName, status) {
  const sql = `SELECT id, title, status, created_at AS createdAt FROM ${tableName}`;
  const [rows] = status
    ? await db.query(`${sql} WHERE status = ? ORDER BY id`, [status])
    : await db.query(`${sql} ORDER BY id`);
  return rows;
}

async function findStatus(tableName, id) {
  const [rows] = await db.query(`SELECT status FROM ${tableName} WHERE id = ?`, [id]);
  return rows[0]?.status ?? null;
}

async function updateStatus(tableName, id, status) {
  await db.query(`UPDATE ${tableName} SET status = ? WHERE id = ?`, [status, id]);
}

module.exports = { tableExists, countByStatus, findByStatus, findStatus, updateStatus };
