const MAX_CODE_LENGTH = 20000;
const MAX_OUTPUTS = 50;

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function isValidOutput(output) {
  return output !== null
    && typeof output === 'object'
    && Number.isInteger(output.testCaseId)
    && ['string', 'number', 'boolean'].includes(typeof output.actualOutput);
}

function validateSubmission(body = {}) {
  const errors = {};

  if (!Number.isInteger(body.challengeId) || body.challengeId < 1) {
    errors.challengeId = 'Choose a challenge before submitting.';
  }

  if (typeof body.code !== 'string' || !body.code.trim()) {
    errors.code = 'Write some code before submitting.';
  } else if (body.code.length > MAX_CODE_LENGTH) {
    errors.code = 'Your code is too long.';
  }

  if (!Array.isArray(body.outputs) || body.outputs.length > MAX_OUTPUTS) {
    errors.outputs = 'Test results are missing.';
  } else if (!body.outputs.every(isValidOutput)) {
    errors.outputs = 'Test results are not valid.';
  }

  return errors;
}

module.exports = { parseId, validateSubmission };