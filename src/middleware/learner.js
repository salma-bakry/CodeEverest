const learners = require('../models/learner.model');
const { recommendedDifficulty } = require('../services/learning_rules.service');

// Loads the learner for the learning routes: req.learner. Use after requireLogin.
// Someone who has not finished onboarding gets 409, and api.js opens the onboarding page.
async function loadLearner(req, res, next) {
  const learner = await learners.findLearner(req.session.user.id);
  if (!learner?.hasProfile) {
    return res.status(409).json({ message: 'Please finish getting started first.', onboarding: true });
  }

  // The language had no published path before, but it may have one now
  if (!learner.path) {
    learner.path = await learners.findPath(
      learner.languageId, recommendedDifficulty(learner.level, learner.placementScore));
    if (learner.path) await learners.setPath(learner.id, learner.path.id);
  }
  req.learner = learner;
  next();
}

module.exports = { loadLearner };
