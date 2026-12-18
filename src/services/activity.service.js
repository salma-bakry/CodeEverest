const progressModel = require('../models/progress.model');
const { updateStreak } = require('./streak.service');

const todayString = () => new Date().toISOString().slice(0, 10);

async function recordActivity(userId) {
  const current = (await progressModel.getStreak(userId)) || {};
  const updated = updateStreak(current, todayString());
  await progressModel.saveStreak(userId, updated);
  return updated;
}

module.exports = { recordActivity };