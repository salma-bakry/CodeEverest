const reports = require('../models/admin_reports.model');
const activity = require('../models/activity.model');
const { REPORTS, PERIODS, periodStart } = require('../services/report_types.service');
const { buildCsv } = require('../services/csv.service');
const { getPagination, buildPageInfo } = require('../services/pagination.service');
const { dayKey, daysFromNow } = require('../services/date.service');
const { parseId } = require('../validators/common.validator');
const { percent } = require('../services/learning_rules.service');

const RECENT_REGISTRATIONS = 5;
const CHART_DAYS = 7;
const DASHBOARD_DAYS = [7, 30, 90];
const CATEGORIES = ['Account', 'Content', 'Access', 'Security'];
const MAX_SEARCH_LENGTH = 100;

// Turns [{ role: 'student', total: 3 }, ...] into { student: 3, ... }
function toRoleCounts(rows) {
  return Object.fromEntries(rows.map((row) => [row.role, Number(row.total)]));
}

async function stats(req, res) {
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
}

// Numbers for the administrator's first page. ?days=7, 30 or 90
async function dashboard(req, res) {
  const days = Number(req.query.days ?? 7);
  if (!DASHBOARD_DAYS.includes(days)) return res.status(400).json({ errors: { days: 'Choose 7, 30 or 90 days.' } });

  const firstDay = daysFromNow(1 - CHART_DAYS);
  firstDay.setHours(0, 0, 0, 0);
  const [totals, visits, paths, feed] = await Promise.all([
    reports.getDashboardTotals(daysFromNow(-days)),
    reports.findStudyHours(firstDay),
    reports.findPathCompletion(),
    reports.findContentActivity(5),
  ]);

  // How many different learners studied on each of the last 7 days
  const learners = new Map(Array.from({ length: CHART_DAYS }, (_, i) => [dayKey(daysFromNow(i + 1 - CHART_DAYS)), new Set()]));
  visits.forEach(({ userId, hour }) => learners.get(dayKey(new Date(Number(hour) * 3600000)))?.add(userId));
  const activeDays = [...learners].map(([day, users]) => ({ day, learners: users.size }));

  res.json({
    days,
    totalUsers: Number(totals.totalUsers),
    newUsers: Number(totals.newUsers),
    activeToday: activeDays.at(-1).learners,
    activeYesterday: activeDays.at(-2).learners,
    lessonsCompleted: Number(totals.lessonsCompleted),
    newLessonsCompleted: Number(totals.newLessonsCompleted),
    quizzes: Number(totals.quizzes),
    passRate: Number(totals.quizzes) ? percent(Number(totals.passed), Number(totals.quizzes)) : null,
    activeDays,
    paths: paths.map((path) => ({
      title: path.title,
      learners: Number(path.learners),
      percent: percent(Number(path.completed), Number(path.lessons) * Number(path.learners)),
    })),
    feed,
  });
}

async function listActivity(req, res) {
  const search = String(req.query.search ?? '').trim().slice(0, MAX_SEARCH_LENGTH);
  const category = CATEGORIES.includes(req.query.category) ? req.query.category : null;
  const { page, pageSize, limit, offset } = getPagination(req.query.page);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [{ events, total }, counts] = await Promise.all([
    activity.findPage({ search, category, limit, offset }),
    activity.countAll(today),
  ]);
  res.json({ events, counts, pagination: buildPageInfo({ page, pageSize, total }) });
}

/* ---------- Reports ---------- */

const sendCsv = (res, name, csv) => {
  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${name}-${dayKey()}.csv"`,
  });
  res.send(csv);
};

const USER_EXPORT_COLUMNS = REPORTS.users.columns;

// Every account, whatever the period
async function exportUsers(req, res) {
  sendCsv(res, 'users', buildCsv(await reports.findUsersForExport(), USER_EXPORT_COLUMNS));
}

async function listExports(req, res) {
  res.json({ exports: await reports.findExports(50) });
}

// Saves the request. The file itself is made when it is downloaded.
async function createExport(req, res) {
  const { type, period } = req.body ?? {};
  const errors = {};
  if (!Object.hasOwn(REPORTS, String(type))) errors.type = 'Choose a report.';
  if (!PERIODS.includes(period)) errors.period = 'Choose a period.';
  if (Object.keys(errors).length) return res.status(400).json({ errors });

  const { user } = req.session;
  const id = await reports.saveExport({ userId: user.id, type, period });
  await activity.record({ actorId: user.id, actorName: user.fullName, action: 'Exported report', target: REPORTS[type].name, category: 'Access' });
  res.status(201).json({ id });
}

async function downloadExport(req, res) {
  const id = parseId(req.params.id);
  const saved = id && (await reports.findExport(id));
  if (!saved) return res.status(404).json({ message: 'Report not found.' });
  // The period is counted from the day the report was requested
  const rows = await reports.findRows(saved.type, periodStart(saved.period, saved.createdAt));
  sendCsv(res, `${saved.type}-report`, buildCsv(rows, REPORTS[saved.type].columns));
}

module.exports = { stats, dashboard, listActivity, exportUsers, listExports, createExport, downloadExport };
