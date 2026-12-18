const { ROLES } = require('../config/roles');

// Content authors can only ever get these. Everything else stays with administrators.
const AUTHOR_KEYS = Object.freeze(['create', 'paths', 'submit']);

// Whether this box on the Permissions tab may be changed
function canChange(permission, role) {
  if (role === ROLES.ADMIN) return !permission.lockedForAdmin;
  return role === ROLES.AUTHOR && AUTHOR_KEYS.includes(permission.key);
}

module.exports = { AUTHOR_KEYS, canChange };
