const express = require('express');
const profile = require('../controllers/profile.controller');
const { requireLogin } = require('../middleware/auth');
const { loadLearner } = require('../middleware/learner');

// The profile page and the "getting started" steps
const router = express.Router();
router.use(requireLogin);

router.get('/', loadLearner, profile.show);
router.get('/languages', profile.languages);
router.put('/', loadLearner, profile.update);
router.get('/placement', profile.placementQuestions);
router.post('/placement', profile.placementResult);
router.post('/onboarding', profile.finishOnboarding);

module.exports = router;
