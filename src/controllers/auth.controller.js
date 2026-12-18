const bcrypt = require('bcrypt');
const auth = require('../models/auth.model');
const learners = require('../models/learner.model');
const adminUsers = require('../models/admin_users.model');
const activity = require('../models/activity.model');
const permissions = require('../models/permission.model');
const { ROLES } = require('../config/roles');
const { REMEMBER_MS } = require('../config/session');
const { HOME_PAGES } = require('../middleware/page_guard');
const { cleanUserInput, validateUserInput } = require('../validators/user_admin.validator');

const SALT_ROUNDS = 10;
const ONBOARDING_PAGE = '/pages/onboarding.html';
const WRONG_LOGIN = 'Email or password is incorrect.';
// Compared when the email is unknown, so both cases take the same time
const UNUSED_HASH = bcrypt.hashSync('no account uses this', SALT_ROUNDS);

// A new session id at login stops someone from reusing an id they knew before
function startSession(req, user, remember) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error);
      req.session.user = { id: user.id, fullName: user.fullName, role: user.role };
      if (remember) req.session.cookie.maxAge = REMEMBER_MS;
      req.session.save((saveError) => (saveError ? reject(saveError) : resolve()));
    });
  });
}

// Students who have not finished onboarding start there
async function homePageFor(user) {
  if (user.role === ROLES.STUDENT && !(await auth.hasLearnerProfile(user.id))) return ONBOARDING_PAGE;
  return HOME_PAGES[user.role];
}

async function register(req, res) {
  // The role is always student. A role sent by the browser is ignored.
  const input = { ...cleanUserInput(req.body), role: ROLES.STUDENT };
  const errors = validateUserInput(input, { requirePassword: true });
  if (Object.keys(errors).length) return res.status(400).json({ errors });

  let id;
  try {
    id = await adminUsers.create({
      fullName: input.fullName,
      email: input.email,
      passwordHash: await bcrypt.hash(input.password, SALT_ROUNDS),
      roleId: await adminUsers.findRoleId(ROLES.STUDENT),
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ errors: { email: 'This email is already registered.' } });
    }
    throw error;
  }

  const user = { id, fullName: input.fullName, role: ROLES.STUDENT };
  await startSession(req, user, false);
  activity.record({ actorId: id, actorName: user.fullName, action: 'Registered account', target: input.email, category: 'Account' });
  res.status(201).json({ user, home: ONBOARDING_PAGE });
}

async function login(req, res) {
  // Objects or lists instead of text are never a real login
  if (typeof req.body?.email !== 'string' || typeof req.body.password !== 'string') {
    return res.status(401).json({ message: WRONG_LOGIN });
  }
  const { email, password } = cleanUserInput(req.body);
  const account = await auth.findByEmail(email);
  const passwordMatches = await bcrypt.compare(password, account?.passwordHash ?? UNUSED_HASH);

  if (!account || !passwordMatches) {
    activity.record({ actorName: 'Unknown user', action: 'Failed login', target: email || '(no email)', category: 'Security' });
    return res.status(401).json({ message: WRONG_LOGIN });
  }
  if (!account.isActive) {
    return res.status(403).json({ message: 'This account is deactivated. Please contact an administrator.' });
  }

  await startSession(req, account, req.body.remember === true);
  activity.record({ actorId: account.id, actorName: account.fullName, action: 'Logged in', target: email, category: 'Account' });
  res.json({ user: req.session.user, home: await homePageFor(account) });
}

function logout(req, res, next) {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie('ce.sid');
    res.json({ message: 'Logged out.' });
  });
}

// Who is logged in, with the numbers shown in the page header
async function me(req, res) {
  const { user } = req.session;
  const isStudent = user.role === ROLES.STUDENT;
  const [learner, keys] = await Promise.all([
    learners.findLearner(user.id),
    isStudent ? [] : permissions.findKeys(user.role),
  ]);
  const needsOnboarding = isStudent && !learner.hasProfile;
  res.json({
    user,
    home: needsOnboarding ? ONBOARDING_PAGE : HOME_PAGES[user.role],
    xp: learner.xp,
    streak: learner.streak,
    permissions: keys,
  });
}

module.exports = { register, login, logout, me };
