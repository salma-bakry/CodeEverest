const express = require('express');
const playground = require('../controllers/playground_controller');
const { requireLogin } = require('../middleware/auth');
const { loadLearner } = require('../middleware/learner');

const router = express.Router();
router.use(requireLogin, loadLearner);

router.get('/challenges', playground.list);
router.post('/challenges/:id/submissions', playground.submit);

module.exports = router;
