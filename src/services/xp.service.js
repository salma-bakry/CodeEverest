// 100 XP per level, so level 1 is 0-99 XP, level 2 is 100-199 XP, and so on.
const XP_PER_LEVEL = 100;

function levelFromXp(totalXp) {
  const xp = Number.isFinite(totalXp) && totalXp > 0 ? Math.floor(totalXp) : 0;
  return {
    level: Math.floor(xp / XP_PER_LEVEL) + 1,
    xpIntoLevel: xp % XP_PER_LEVEL,
    xpForNextLevel: XP_PER_LEVEL,
  };
}

// XP is given only the first time a challenge is passed (NFR-36).
function shouldAwardXp({ passedNow, alreadyPassedBefore }) {
  return passedNow && !alreadyPassedBefore;
}

module.exports = { XP_PER_LEVEL, levelFromXp, shouldAwardXp };