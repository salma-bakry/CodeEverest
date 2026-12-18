const db = require('../db');
const { escapeLike } = require('../services/search.service');

// Adds a row to the activity log. A problem here must never stop the real action,
// so it is only written to the server console.
async function record({ actorId = null, actorName, action, target, category }) {
  try {
    await db.query(
      'INSERT INTO activity_log (actor_id, actor_name, action, target, category) VALUES (?, ?, ?, ?, ?)',
      [actorId, actorName, action, String(target).slice(0, 255), category]
    );
  } catch (error) {
    console.error('Activity log:', error.message);
  }
}

// One page of the log, newest first. category = null shows every category.
async function findPage({ search, category, limit, offset }) {
  const conditions = [];
  const values = [];
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    conditions.push('(actor_name LIKE ? OR action LIKE ? OR target LIKE ?)');
    values.push(pattern, pattern, pattern);
  }
  if (category) {
    conditions.push('category = ?');
    values.push(category);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [[events], [[{ total }]]] = await Promise.all([
    db.query(
      `SELECT actor_name AS actor, action, target, category, created_at AS createdAt
       FROM activity_log ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, [...values, limit, offset]),
    db.query(`SELECT COUNT(*) AS total FROM activity_log ${where}`, values),
  ]);
  return { events, total: Number(total) };
}

async function countAll(startOfToday) {
  const [[counts]] = await db.query(
    `SELECT COUNT(*) AS total, COUNT(CASE WHEN created_at >= ? THEN 1 END) AS today,
            COUNT(CASE WHEN action = 'Logged in' THEN 1 END) AS logins,
            COUNT(CASE WHEN action = 'Failed login' THEN 1 END) AS failed
     FROM activity_log`, [startOfToday]);
  return Object.fromEntries(Object.entries(counts).map(([key, value]) => [key, Number(value)]));
}

module.exports = { record, findPage, countAll };
