// Lists, status changes and history of all content. Editing is in content_item.model.js.
const db = require('../db');
const { CONTENT_TYPES, CHALLENGE_KINDS } = require('../services/content_workflow.service');

// The table name comes only from CONTENT_TYPES (never from the URL directly),
// so it is safe to put into the SQL text. Values always use "?" placeholders.
function sourceOf(type) {
  const kind = CHALLENGE_KINDS[type];
  return { table: CONTENT_TYPES[type], where: kind ? 'kind = ?' : '1 = 1', values: kind ? [kind] : [] };
}

// SQL that leaves out content which was deleted but kept for the results of students
function notDeleted(type, column) {
  const types = CHALLENGE_KINDS[type] ? "'challenge', 'boss_fight'" : `'${type}'`;
  return `NOT EXISTS (SELECT 1 FROM content_changes gone WHERE gone.content_type IN (${types})
    AND gone.content_id = ${column} AND gone.action = 'delete' AND gone.state = 'approved')`;
}

async function countByStatus(type) {
  const { table, where, values } = sourceOf(type);
  const [rows] = await db.query(`SELECT status, COUNT(*) AS total FROM ${table} WHERE ${where} AND ${notDeleted(type, `${table}.id`)} GROUP BY status`, values);
  return rows;
}

async function findByStatus(type, status) {
  const { table, where, values } = sourceOf(type);
  const [rows] = await db.query(
    `SELECT id, title, status, created_at AS createdAt FROM ${table}
     WHERE ${where} AND ${notDeleted(type, `${table}.id`)} ${status ? 'AND status = ?' : ''} ORDER BY id`,
    status ? [...values, status] : values
  );
  return rows;
}

// Everything in one list, with open change requests. Challenges have no author or "updated" column,
// so those come from their review history.
async function findAll() {
  const [[items], [reviews], [changes], [ready]] = await Promise.all([
    db.query(
      `SELECT 'path' AS type, p.id, p.title, NULL AS path, CAST(p.difficulty AS CHAR) AS difficulty, CAST(p.status AS CHAR) AS status,
              p.updated_at AS updatedAt, u.full_name AS author
       FROM learning_paths p LEFT JOIN users u ON u.id = p.author_id
       UNION ALL
       SELECT 'lesson', l.id, l.title, p.title, CAST(l.difficulty AS CHAR), CAST(l.status AS CHAR), l.updated_at, u.full_name
       FROM lessons l LEFT JOIN learning_paths p ON p.id = l.path_id LEFT JOIN users u ON u.id = l.author_id
       UNION ALL
       SELECT 'quiz', q.id, q.title, p.title, CAST(q.difficulty AS CHAR), CAST(q.status AS CHAR), q.updated_at, u.full_name
       FROM quizzes q LEFT JOIN learning_paths p ON p.id = q.path_id LEFT JOIN users u ON u.id = q.author_id
       UNION ALL
       SELECT IF(c.kind = 'boss_fight', 'boss_fight', 'challenge'), c.id, c.title,
              (SELECT MIN(p.title) FROM path_steps s JOIN learning_paths p ON p.id = s.path_id WHERE s.challenge_id = c.id),
              CAST(c.difficulty AS CHAR), CAST(c.status AS CHAR), c.created_at, NULL
       FROM challenges c`
    ),
    db.query(
      `SELECT * FROM (
         SELECT r.content_type AS type, r.content_id AS id, r.from_status AS fromStatus, r.to_status AS toStatus,
                r.comment, r.created_at AS createdAt, u.full_name AS actor,
                ROW_NUMBER() OVER (PARTITION BY r.content_type, r.content_id ORDER BY r.created_at DESC, r.id DESC) AS place
         FROM content_reviews r LEFT JOIN users u ON u.id = r.actor_id
       ) latest WHERE place = 1`
    ),
    db.query(
      `SELECT c.id, c.content_type AS type, c.content_id AS contentId, c.action, c.state, c.comment, c.updated_at AS updatedAt,
              u.full_name AS author
       FROM content_changes c LEFT JOIN users u ON u.id = c.author_id WHERE c.state <> 'approved' OR c.action = 'delete'`),
    db.query(
      `SELECT DISTINCT s.path_id AS pathId FROM path_steps s JOIN lessons l ON l.id = s.lesson_id AND l.status = 'published'`),
  ]);
  const keyOf = (change) => `${change.type}:${change.contentId}`;
  const deleted = new Set(changes.filter((change) => change.state === 'approved').map(keyOf));
  const open = new Map(changes.filter((change) => change.state !== 'approved').map((change) => [keyOf(change), change]));
  const readyPaths = new Set(ready.map((row) => row.pathId));
  const latest = new Map(reviews.map((r) => [`${r.type}:${r.id}`, r]));
  return items
    .filter((item) => !deleted.has(`${item.type}:${item.id}`))
    .map((item) => {
      const review = latest.get(`${item.type}:${item.id}`);
      const sentBack = item.status === 'draft' && review?.fromStatus === 'in_review';
      return {
        ...item,
        author: item.author ?? (review?.toStatus === 'in_review' ? review.actor : null),
        updatedAt: review && review.createdAt > item.updatedAt ? review.createdAt : item.updatedAt,
        sentBack,
        comment: sentBack ? review.comment : null,
        change: open.get(`${item.type}:${item.id}`) ?? null,
        canPublish: item.type !== 'path' || readyPaths.has(item.id), // an empty path cannot go live
      };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt || a.title.localeCompare(b.title));
}

async function findStatus(type, id) {
  const { table, where, values } = sourceOf(type);
  const [rows] = await db.query(`SELECT status FROM ${table} WHERE ${where} AND id = ?`, [...values, id]);
  return rows[0]?.status ?? null;
}

// Changes the status and keeps the history. Returns false when someone else changed it first.
async function changeStatus({ type, id, title, from, to, actorId, comment }) {
  const { table, where, values } = sourceOf(type);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.query(
      `UPDATE ${table} SET status = ? WHERE ${where} AND id = ? AND status = ?`, [to, ...values, id, from]);
    if (result.affectedRows) {
      await connection.query(
        `INSERT INTO content_reviews (content_type, content_id, title, actor_id, from_status, to_status, comment)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [type, id, title, actorId, from, to, comment || null]
      );
    }
    await connection.commit();
    return result.affectedRows > 0;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// The newest decisions of administrators: published, sent back, unpublished
async function findDecisions(limit) {
  const [rows] = await db.query(
    `SELECT r.content_type AS type, r.content_id AS id, r.title, r.from_status AS fromStatus, r.to_status AS toStatus,
            r.comment, r.created_at AS createdAt, u.full_name AS actor
     FROM content_reviews r LEFT JOIN users u ON u.id = r.actor_id
     WHERE r.to_status <> 'in_review' ORDER BY r.created_at DESC, r.id DESC LIMIT ?`,
    [limit]
  );
  return rows;
}

// Why an administrator sent this draft back, or null
async function findSentBackComment(type, id) {
  const [rows] = await db.query(
    `SELECT from_status AS fromStatus, comment FROM content_reviews WHERE content_type = ? AND content_id = ?
     ORDER BY created_at DESC, id DESC LIMIT 1`, [type, id]);
  return rows[0]?.fromStatus === 'in_review' ? rows[0].comment : null;
}

async function wasPublished(type, id) {
  const [rows] = await db.query(
    `SELECT 1 FROM content_reviews WHERE content_type = ? AND content_id = ?
     AND (from_status = 'published' OR to_status = 'published') LIMIT 1`, [type, id]);
  return rows.length > 0;
}

module.exports = {
  countByStatus, findByStatus, findAll, findStatus, changeStatus, findDecisions, findSentBackComment, wasPublished, notDeleted,
};
