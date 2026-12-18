const db = require('../db');

// Totals for the admin dashboard. Only the users and roles tables exist so far.
async function getUserTotals() {
  const [[totals]] = await db.query(`
    SELECT COUNT(*) AS totalUsers,
           COUNT(CASE WHEN is_active THEN 1 END) AS activeUsers,
           COUNT(CASE WHEN created_at >= NOW() - INTERVAL 7 DAY THEN 1 END) AS newUsersLast7Days
    FROM users`);
  return totals;
}

async function countUsersByRole() {
  const [rows] = await db.query(`
    SELECT r.name AS role, COUNT(u.id) AS total
    FROM roles r
    LEFT JOIN users u ON u.role_id = r.id
    GROUP BY r.id, r.name
    ORDER BY r.id`);
  return rows;
}

async function findRecentRegistrations(limit) {
  const [rows] = await db.query(`
    SELECT full_name AS fullName, email, created_at AS createdAt
    FROM users
    ORDER BY created_at DESC, id DESC
    LIMIT ?`, [limit]);
  return rows;
}

// Column names become the CSV headers in the controller
async function findUsersForExport() {
  const [rows] = await db.query(`
    SELECT u.id, u.full_name AS fullName, u.email, r.name AS role,
           CASE WHEN u.is_active THEN 'Active' ELSE 'Inactive' END AS status,
           u.created_at AS createdAt
    FROM users u
    JOIN roles r ON r.id = u.role_id
    ORDER BY u.id`);
  return rows;
}

module.exports = {
  getUserTotals,
  countUsersByRole,
  findRecentRegistrations,
  findUsersForExport,
};
