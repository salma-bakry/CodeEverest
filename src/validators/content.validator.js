const { CONTENT_STATUSES } = require('../services/content_workflow.service');

// Returns an object of problems, empty when the status is valid
function validateStatusInput(body = {}) {
  if (!CONTENT_STATUSES.includes(body.status)) {
    return { status: `Status must be one of: ${CONTENT_STATUSES.join(', ')}.` };
  }
  return {};
}

module.exports = { validateStatusInput };
