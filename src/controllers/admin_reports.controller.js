const reports = require('../models/admin_reports.model');
const { buildCsv } = require('../services/csv.service');
const { sendServerError } = require('../services/server_error.service');

const RECENT_REGISTRATIONS = 5;

const USER_EXPORT_COLUMNS = [
  { header: 'ID', key: 'id' },
  { header: 'Full name', key: 'fullName' },
  { header: 'Email', key: 'email' },
  { header: 'Role', key: 'role' },
  { header: 'Status', key: 'status' },
  { header: 'Created at', key: 'createdAt' },
];

// Turns [{ role: 'student', total: 3 }, ...] into { student: 3, ... }
function toRoleCounts(rows) {
  return Object.fromEntries(rows.map((row) => [row.role, Number(row.total)]));
}

async function stats(req, res) {
  try {
    const [totals, roleRows, recent] = await Promise.all([
      reports.getUserTotals(),
      reports.countUsersByRole(),
      reports.findRecentRegistrations(RECENT_REGISTRATIONS),
    ]);
    res.json({
      stats: {
        totalUsers: Number(totals.totalUsers),
        activeUsers: Number(totals.activeUsers),
        newUsersLast7Days: Number(totals.newUsersLast7Days),
        usersByRole: toRoleCounts(roleRows),
        recentRegistrations: recent,
      },
    });
  } catch (error) {
    sendServerError(res, error);
  }
}

async function exportUsers(req, res) {
  try {
    const rows = await reports.findUsersForExport();
    const date = new Date().toISOString().slice(0, 10);
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="users-${date}.csv"`,
    });
    res.send(buildCsv(rows, USER_EXPORT_COLUMNS));
  } catch (error) {
    sendServerError(res, error);
  }
}

module.exports = { stats, exportUsers };
