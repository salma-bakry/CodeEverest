const express = require('express');
const controller = require('../controllers/playground.controller');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();

router.get('/challenges', requireLogin, controller.list);
router.get('/challenges/:id', requireLogin, controller.getOne);
router.post('/submissions', requireLogin, controller.submit);

module.exports = router;