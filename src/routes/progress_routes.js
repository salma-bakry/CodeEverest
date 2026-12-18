const express = require('express');
const controller = require('../controllers/progress.controller');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireLogin, controller.getProgress);
router.get('/xp', requireLogin, controller.getXp);
router.post('/streak/touch', requireLogin, controller.touchStreak);

module.exports = router;