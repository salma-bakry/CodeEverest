const path = require('path');
const { ROLES } = require('../config/roles');

// Which role may open each protected HTML page. Pages not listed here are public.
const ADMIN_PAGES = [ROLES.ADMIN];
const CONTENT_PAGES = [ROLES.ADMIN, ROLES.AUTHOR];

const PAGE_RULES = Object.freeze({
  'admin-dashboard.html': ADMIN_PAGES,
  'users-management.html': ADMIN_PAGES,
  'reports.html': ADMIN_PAGES,
  'activity.html': ADMIN_PAGES,
  'approvals.html': ADMIN_PAGES,
  'content-management.html': CONTENT_PAGES,
  'content-editor.html': CONTENT_PAGES,
  'learning-paths.html': CONTENT_PAGES,
  // Learner pages: any logged-in user
  'dashboard.html': [],
  'roadmap.html': [],
  'lesson.html': [],
  'quiz.html': [],
  'playground.html': [],
  'progress.html': [],
  'onboarding.html': [],
  'profile.html': [],
});

const PAGE_PREFIX = '/pages/';
const LOGIN_PAGE = '/pages/login.html';

// Where each role lands when they open a page they are not allowed to see
const HOME_PAGES = Object.freeze({
  [ROLES.STUDENT]: '/pages/dashboard.html',
  [ROLES.AUTHOR]: '/pages/content-management.html',
  [ROLES.ADMIN]: '/pages/admin-dashboard.html',
});

// Returns the page name for a request path such as /pages/reports.html, or null
function pageNameFrom(requestPath) {
  // Other spellings of the same address (%64ashboard.html, //dashboard.html, Dashboard.html)
  // can still open the file, so they are tidied up before the check.
  let cleanPath;
  try { cleanPath = decodeURIComponent(requestPath); } catch { return null; }
  cleanPath = path.posix.normalize(cleanPath.replace(/\\/g, '/')).toLowerCase();
  if (!cleanPath.startsWith(PAGE_PREFIX)) return null;
  return cleanPath.slice(PAGE_PREFIX.length).replace(/[. ]+$/, '');
}

// Express middleware: runs before express.static so protected files are checked first
function pageGuard(req, res, next) {
  const page = pageNameFrom(req.path);
  if (!Object.hasOwn(PAGE_RULES, page)) return next();

  const user = req.session?.user;
  if (!user) return res.redirect(LOGIN_PAGE);

  const allowedRoles = PAGE_RULES[page];
  const roleAllowed = allowedRoles.length === 0 || allowedRoles.includes(user.role);
  if (!roleAllowed) return res.redirect(HOME_PAGES[user.role] ?? LOGIN_PAGE);

  next();
}

module.exports = { pageGuard, pageNameFrom, PAGE_RULES, HOME_PAGES };
