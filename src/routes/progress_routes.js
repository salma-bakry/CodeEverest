const express = require('express');
const progress = require('../controllers/progress.controller');
const { requireLogin } = require('../middleware/auth');
const { loadLearner } = require('../middleware/learner');

// Data for the dashboard and the progress page
const router = express.Router();
router.use(requireLogin, loadLearner);

router.get('/', progress.overview);
router.get('/goals', progress.goals);
router.put('/goals/:id', progress.updateGoal);

module.exports = router;
