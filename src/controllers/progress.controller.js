const progressModel = require('../models/progress.model');
const submissionModel = require('../models/submission.model');
const { levelFromXp } = require('../services/xp.service');
const { recordActivity } = require('../services/activity.service');

const SERVER_ERROR = { message: 'Something went wrong. Please try again.' };
const RECENT_ACTIVITY_LIMIT = 5;
const EMPTY_STREAK = { currentStreak: 0, longestStreak: 0 };

async function getXp(req, res) {
  try {
    const totalXp = await progressModel.getTotalXp(req.session.user.id);
    res.json({ totalXp, ...levelFromXp(totalXp) });
  } catch (error) {
    console.error(error);
    res.status(500).json(SERVER_ERROR);
  }
}

async function getProgress(req, res) {
  const userId = req.session.user.id;
  try {
    const [totalXp, streak, solvedChallenges, recentActivity] = await Promise.all([
      progressModel.getTotalXp(userId),
      progressModel.getStreak(userId),
      submissionModel.countSolved(userId),
      submissionModel.findRecent(userId, RECENT_ACTIVITY_LIMIT),
    ]);

    res.json({
      xp: { totalXp, ...levelFromXp(totalXp) },
      streak: streak || EMPTY_STREAK,
      solvedChallenges,
      recentActivity,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json(SERVER_ERROR);
  }
}

async function touchStreak(req, res) {
  try {
    const streak = await recordActivity(req.session.user.id);
    res.json({ currentStreak: streak.currentStreak, longestStreak: streak.longestStreak });
  } catch (error) {
    console.error(error);
    res.status(500).json(SERVER_ERROR);
  }
}

module.exports = { getXp, getProgress, touchStreak };