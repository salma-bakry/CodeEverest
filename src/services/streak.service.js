const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Dates are plain 'YYYY-MM-DD' strings, so time zones and clock times never get in the way.
function daysBetween(fromDate, toDate) {
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / MS_PER_DAY);
}

// Studying on consecutive days adds 1, missing a day resets to 1, the same day changes nothing.
function updateStreak({ currentStreak = 0, longestStreak = 0, lastActivityDate = null }, today) {
  let current;

  if (!lastActivityDate) {
    current = 1;
  } else {
    const gap = daysBetween(lastActivityDate, today);
    if (gap <= 0) return { currentStreak, longestStreak, lastActivityDate };
    current = gap === 1 ? currentStreak + 1 : 1;
  }

  return {
    currentStreak: current,
    longestStreak: Math.max(longestStreak, current),
    lastActivityDate: today,
  };
}

module.exports = { daysBetween, updateStreak };