// Requests of content authors to change or delete content that is already published.
// The live content stays as it is until an administrator approves the request.
const db = require('../db');
const { withLockedItem } = require('./content_item.model');

const OPEN = "c.state IN ('pending', 'sent_back')";
const SELECT = `
  SELECT c.id, c.content_type AS type, c.content_id AS contentId, c.title, c.action, c.state, c.version, c.comment,
         c.data, c.updated_at AS updatedAt, u.full_name AS author
  FROM content_changes c LEFT JOIN users u ON u.id = c.author_id`;
const read = (row) => (row ? { ...row, data: JSON.parse(row.data || '{}') } : null);

// The request that still waits, or was sent back to the author. At most one per content.
async function findOpen(type, contentId) {
  const [[row]] = await db.query(`${SELECT} WHERE c.content_type = ? AND c.content_id = ? AND ${OPEN} LIMIT 1`, [type, contentId]);
  return read(row);
}

async function findOpenById(id) {
  const [[row]] = await db.query(`${SELECT} WHERE c.id = ? AND ${OPEN}`, [id]);
  return read(row);
}

async function countPending() {
  const [[{ total }]] = await db.query("SELECT COUNT(*) AS total FROM content_changes WHERE state = 'pending'");
  return Number(total);
}

// Adds the request, or replaces the open one. Returns null when the content changed its status meanwhile.
function request({ type, item, action, data, authorId }) {
  return withLockedItem({ type, id: item.id, status: item.status }, async (connection) => {
    const values = { title: item.title, action, data: JSON.stringify(data), state: 'pending', comment: null, author_id: authorId };
    const [result] = await connection.query(
      `UPDATE content_changes c SET ?, version = version + 1 WHERE content_type = ? AND content_id = ? AND ${OPEN}`,
      [values, type, item.id]);
    if (!result.affectedRows) {
      await connection.query('INSERT INTO content_changes SET ?', { ...values, content_type: type, content_id: item.id });
    }
    return true;
  });
}

async function withdraw(id) {
  const [result] = await db.query(`DELETE c FROM content_changes c WHERE c.id = ? AND ${OPEN}`, [id]);
  return result.affectedRows > 0;
}

// Approves or sends back. `apply` makes the change in the same transaction, so both happen or none.
// Returns null when somebody else decided first, or when the author changed the request after it was read.
function decide({ change, status, version, state, comment = null, userId }, apply) {
  return withLockedItem({ type: change.type, id: change.contentId, status }, async (connection) => {
    const [result] = await connection.query(
      `UPDATE content_changes SET state = ?, comment = ?, decided_by = ?, decided_at = CURRENT_TIMESTAMP
       WHERE id = ? AND state = 'pending' AND version = ?`, [state, comment, userId, change.id, version]);
    if (!result.affectedRows) return null;
    if (apply) await apply(connection);
    return true;
  });
}

async function findDecisions(limit) {
  const [rows] = await db.query(
    `SELECT c.content_type AS type, c.content_id AS id, c.title, c.action, c.state, c.comment,
            c.decided_at AS createdAt, u.full_name AS actor
     FROM content_changes c LEFT JOIN users u ON u.id = c.decided_by
     WHERE c.decided_at IS NOT NULL AND c.state <> 'pending' ORDER BY c.decided_at DESC, c.id DESC LIMIT ?`, [limit]);
  return rows;
}

module.exports = { findOpen, findOpenById, countPending, request, withdraw, decide, findDecisions };
