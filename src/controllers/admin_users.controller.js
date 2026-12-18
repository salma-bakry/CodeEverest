const bcrypt = require('bcrypt');
const adminUsers = require('../models/admin_users.model');
const { getPagination, buildPageInfo } = require('../services/pagination.service');
const { canDeactivate, canRemoveAdminRole } = require('../services/user_rules.service');
const {
  cleanUserInput,
  validateUserInput,
  validatePassword,
  validateRoleName,
  validateActiveFlag,
} = require('../validators/user_admin.validator');
const { parseId } = require('../validators/common.validator');
const { sendServerError } = require('../services/server_error.service');

const SALT_ROUNDS = 10;
const MAX_SEARCH_LENGTH = 100;
const DUPLICATE_KEY = 'ER_DUP_ENTRY';
const ROW_HAS_REFERENCES = 'ER_ROW_IS_REFERENCED_2';
const EMAIL_TAKEN = 'This email is already registered.';

// Reads :id from the URL and loads that user.
// Sends 404 and returns null when the user does not exist.
async function loadUser(req, res) {
  const id = parseId(req.params.id);
  const user = id ? await adminUsers.findById(id) : null;
  if (!user) {
    res.status(404).json({ message: 'User not found.' });
    return null;
  }
  return user;
}

async function list(req, res) {
  const search = String(req.query.search ?? '').trim().slice(0, MAX_SEARCH_LENGTH);
  const { page, pageSize, limit, offset } = getPagination(req.query.page);
  try {
    const { users, total } = await adminUsers.findPage({ search, limit, offset });
    res.json({ users, pagination: buildPageInfo({ page, pageSize, total }) });
  } catch (error) {
    sendServerError(res, error);
  }
}

async function create(req, res) {
  const input = cleanUserInput(req.body);
  const errors = validateUserInput(input, { requirePassword: true });
  if (Object.keys(errors).length) return res.status(400).json({ errors });

  try {
    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
    const roleId = await adminUsers.findRoleId(input.role);
    const id = await adminUsers.create({
      fullName: input.fullName,
      email: input.email,
      passwordHash,
      roleId,
    });
    res.status(201).json({ id });
  } catch (error) {
    if (error.code === DUPLICATE_KEY) return res.status(409).json({ errors: { email: EMAIL_TAKEN } });
    sendServerError(res, error);
  }
}

async function update(req, res) {
  // Name and email only. Passwords and roles have their own endpoints.
  const input = { ...cleanUserInput(req.body), password: '' };
  const errors = validateUserInput(input, { requirePassword: false });
  if (Object.keys(errors).length) return res.status(400).json({ errors });

  try {
    const user = await loadUser(req, res);
    if (!user) return;
    await adminUsers.updateDetails(user.id, input);
    res.json({ user: await adminUsers.findById(user.id) });
  } catch (error) {
    if (error.code === DUPLICATE_KEY) return res.status(409).json({ errors: { email: EMAIL_TAKEN } });
    sendServerError(res, error);
  }
}

async function resetPassword(req, res) {
  const password = String(req.body?.password ?? '');
  const passwordError = validatePassword(password);
  if (passwordError) return res.status(400).json({ errors: { password: passwordError } });

  try {
    const user = await loadUser(req, res);
    if (!user) return;
    await adminUsers.updatePasswordHash(user.id, await bcrypt.hash(password, SALT_ROUNDS));
    res.json({ message: 'Password reset.' });
  } catch (error) {
    sendServerError(res, error);
  }
}

async function updateStatus(req, res) {
  const isActive = req.body?.isActive;
  const flagError = validateActiveFlag(isActive);
  if (flagError) return res.status(400).json({ errors: { isActive: flagError } });

  try {
    const user = await loadUser(req, res);
    if (!user) return;
    if (!isActive && !canDeactivate(req.session.user.id, user.id)) {
      return res.status(403).json({ message: 'You cannot deactivate your own account.' });
    }
    await adminUsers.updateActive(user.id, isActive);
    res.json({ message: isActive ? 'Account reactivated.' : 'Account deactivated.' });
  } catch (error) {
    sendServerError(res, error);
  }
}

async function updateRole(req, res) {
  const role = req.body?.role;
  const roleError = validateRoleName(role);
  if (roleError) return res.status(400).json({ errors: { role: roleError } });

  try {
    const user = await loadUser(req, res);
    if (!user) return;
    const administratorCount = await adminUsers.countAdministrators();
    if (!canRemoveAdminRole(user.role, role, administratorCount)) {
      return res.status(403).json({ message: 'At least one administrator must remain.' });
    }
    await adminUsers.updateRole(user.id, await adminUsers.findRoleId(role));
    res.json({ message: 'Role updated.' });
  } catch (error) {
    sendServerError(res, error);
  }
}

async function remove(req, res) {
  try {
    const user = await loadUser(req, res);
    if (!user) return;
    if (!canDeactivate(req.session.user.id, user.id)) {
      return res.status(403).json({ message: 'You cannot delete your own account.' });
    }
    await adminUsers.remove(user.id);
    res.json({ message: 'Account deleted.' });
  } catch (error) {
    // Later tables (progress, quiz attempts) point at users, so the database may refuse
    if (error.code === ROW_HAS_REFERENCES) {
      return res.status(409).json({ message: 'This account has learning data. Deactivate it instead.' });
    }
    sendServerError(res, error);
  }
}

module.exports = { list, create, update, resetPassword, updateStatus, updateRole, remove };
