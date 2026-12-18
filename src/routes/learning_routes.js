const express = require('express');
const learning = require('../controllers/learning.controller');
const { requireLogin } = require('../middleware/auth');
const { loadLearner } = require('../middleware/learner');

// Lessons, quizzes and the progress they give
const router = express.Router();
router.use(requireLogin, loadLearner);

router.get('/path', learning.showPath);
router.post('/reset', learning.resetProgress);
router.get('/lessons/:id', learning.showLesson);
router.post('/lessons/:id/task', learning.checkTask);
router.post('/lessons/:id/complete', learning.markComplete);
router.post('/quizzes', learning.startQuiz);
router.post('/quizzes/:id/answers', learning.answerQuestion);
router.post('/quizzes/:id/finish', learning.finishQuiz);

module.exports = router;
