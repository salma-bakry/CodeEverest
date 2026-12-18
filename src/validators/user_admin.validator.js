const { ROLE_LIST } = require('../config/roles');

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72; // bcrypt ignores everything after 72 bytes
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Trims the text fields so validation and saving see the same values
function cleanUserInput(body = {}) {
  return {
    fullName: String(body.fullName ?? '').trim(),
    email: String(body.email ?? '').trim().toLowerCase(),
    password: String(body.password ?? ''),
    role: body.role,
  };
}

// Returns an object of problems, empty when the input is valid
function validateUserInput(input, { requirePassword }) {
  const errors = {};

  if (input.fullName.length < 2 || input.fullName.length > 100) {
    errors.fullName = 'Full name must be between 2 and 100 characters.';
  }
  if (input.email.length > 255 || !EMAIL_PATTERN.test(input.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (requirePassword || input.password) {
    const passwordError = validatePassword(input.password);
    if (passwordError) errors.password = passwordError;
  }
  if (requirePassword) {
    const roleError = validateRoleName(input.role);
    if (roleError) errors.role = roleError;
  }
  return errors;
}

// Returns a message when the password is too short, otherwise null
function validatePassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) return 'Password is too long.';
  return null;
}

// Returns a message when the role is not one of the three roles, otherwise null
function validateRoleName(role) {
  return ROLE_LIST.includes(role) ? null : 'Choose a valid role.';
}

// Checks that the value sent for "isActive" is really true or false
function validateActiveFlag(value) {
  return typeof value === 'boolean' ? null : 'isActive must be true or false.';
}

module.exports = {
  MIN_PASSWORD_LENGTH,
  cleanUserInput,
  validateUserInput,
  validatePassword,
  validateRoleName,
  validateActiveFlag,
};
