const { ROLES } = require('../config/roles');

// Content types from the URL, mapped to their table.
// The URL value is checked against this list, so user input never becomes a table name.
const CONTENT_TYPES = Object.freeze({
  path: 'learning_paths',
  lesson: 'lessons',
  quiz: 'quizzes',
  challenge: 'challenges',
  boss_fight: 'challenges',
});

// Practice challenges and Boss Fights share one table. The `kind` column tells them apart.
const CHALLENGE_KINDS = Object.freeze({ challenge: 'practice', boss_fight: 'boss_fight' });

const CONTENT_STATUSES = Object.freeze(['draft', 'in_review', 'published']);

// Allowed moves. Anything else is "invalid" (409).
const TRANSITIONS = Object.freeze({
  draft: ['in_review'],
  in_review: ['published', 'draft'],
  published: ['draft'],
});

function isContentType(type) {
  return Object.hasOwn(CONTENT_TYPES, type);
}

function isContentStatus(status) {
  return CONTENT_STATUSES.includes(status);
}

// Returns null when the move is allowed, otherwise 'invalid' (wrong step)
// or 'forbidden' (right step, but this role may not do it).
function getTransitionProblem({ from, to, role }) {
  if (!TRANSITIONS[from]?.includes(to)) return 'invalid';

  if (role === ROLES.ADMIN) return null;

  // Content authors may only submit a draft for review. Only administrators publish.
  const authorSubmits = from === 'draft' && to === 'in_review';
  return role === ROLES.AUTHOR && authorSubmits ? null : 'forbidden';
}

// The permission (role_permissions) needed for a move
function permissionFor(from, to) {
  if (to === 'in_review') return 'submit';
  return from === 'in_review' && to === 'draft' ? 'approve' : 'publish';
}

// How a role may change content: 'now', 'approval' (an administrator decides first) or null (not at all)
function editMode(status, role) {
  if (role === ROLES.ADMIN) return 'now';
  if (role !== ROLES.AUTHOR) return null;
  return status === 'published' ? 'approval' : 'now';
}

// Content that students could see before counts as published, also when it is a draft again
const deleteMode = (status, role, wasPublished) => editMode(wasPublished ? 'published' : status, role);

module.exports = {
  CONTENT_TYPES,
  CHALLENGE_KINDS,
  CONTENT_STATUSES,
  isContentType,
  isContentStatus,
  getTransitionProblem,
  permissionFor,
  editMode,
  deleteMode,
};
