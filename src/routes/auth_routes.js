const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const auth = require('../controllers/auth.controller');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();
const MINUTE = 60 * 1000;
const message = { message: 'Too many attempts. Please wait a few minutes and try again.' };
const shared = { standardHeaders: 'draft-8', legacyHeaders: false, message };

// Wrong passwords: 10 for one email from one address in 15 minutes
const loginLimit = rateLimit({
  ...shared,
  windowMs: 15 * MINUTE,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.email ?? '').trim().toLowerCase()}`,
});
// New accounts: 30 from one address in an hour (a whole class may share one address)
const registerLimit = rateLimit({ ...shared, windowMs: 60 * MINUTE, limit: 30 });

router.post('/register', registerLimit, auth.register);
router.post('/login', loginLimit, auth.login);
router.post('/logout', auth.logout);
router.get('/me', requireLogin, auth.me);

module.exports = router;
