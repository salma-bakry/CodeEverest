// Server-side login and role checks. Never rely on hiding links in the browser.
const users = require('../models/auth.model');
const permissions = require('../models/permission.model');

// Reads the logged-in user again from the database on each request, so a changed role
// or a deactivated account works immediately and not only after the next login.
async function refreshUser(req, res, next) {
  const current = req.session.user;
  if (!current) return next();

  const user = await users.findActiveById(current.id);
  if (!user) {
    return req.session.regenerate(next); // deleted or deactivated: log out
  }
  if (user.role !== current.role || user.fullName !== current.fullName) req.session.user = user;
  next();
}

// Blocks changes sent from another website (extra protection on top of the sameSite cookie)
function sameOriginOnly(req, res, next) {
  const origin = req.get('origin');
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || !origin) return next();
  let host = null;
  try { host = new URL(origin).host; } catch { /* not a valid address */ }
  if (host !== req.get('host')) return res.status(403).json({ message: 'Request blocked.' });
  next();
}

// Blocks requests from visitors who are not logged in
function requireLogin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ message: 'Please log in.' });
  next();
}

// Blocks logged-in users whose role is not in the list
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session.user) return res.status(401).json({ message: 'Please log in.' });
    if (!roles.includes(req.session.user.role)) {
      return res.status(403).json({ message: 'You do not have permission.' });
    }
    next();
  };
}

// Blocks roles without this permission (the Permissions tab). Use after requireRole.
// `key` can also be a function that reads the key from the request.
function requirePermission(key) {
  return async (req, res, next) => {
    const needed = typeof key === 'function' ? key(req) : key;
    const keys = await permissions.findKeys(req.session.user.role);
    if (!keys.includes(needed)) return res.status(403).json({ message: 'You do not have permission.' });
    next();
  };
}

module.exports = { refreshUser, sameOriginOnly, requireLogin, requireRole, requirePermission };
