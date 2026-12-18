const { ROLES } = require('../config/roles');

// Content types from the URL, mapped to the table names that the other members create.
// The URL value is checked against this list, so user input never becomes a table name.
const CONTENT_TYPES = Object.freeze({
  path: 'learning_paths',
  lesson: 'lessons',
  quiz: 'quizzes',
  challenge: 'challenges',
  boss_fight: 'boss_fights',
});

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

module.exports = {
  CONTENT_TYPES,
  CONTENT_STATUSES,
  isContentType,
  isContentStatus,
  getTransitionProblem,
};
