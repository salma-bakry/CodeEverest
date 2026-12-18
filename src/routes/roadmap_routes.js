const express = require('express');
const { showRoadmap } = require('../controllers/learning.controller');
const { requireLogin } = require('../middleware/auth');
const { loadLearner } = require('../middleware/learner');

const router = express.Router();
router.get('/', requireLogin, loadLearner, showRoadmap);

module.exports = router;
