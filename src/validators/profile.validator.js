const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MINUTES = [15, 30, 60, 90];
const LEVELS = ['beginner', 'some', 'advanced'];

const isListOf = (value, allowed) =>
  Array.isArray(value) && new Set(value).size === value.length && value.every((item) => allowed.includes(item));

// Checks the learning preferences. `goals` is the list of goals in the database.
function validatePreferences(body, goals) {
  const errors = {};
  if (typeof body.language !== 'string' || !body.language) errors.language = 'Choose a language.';
  if (!isListOf(body.goals, goals)) errors.goals = 'Choose goals from the list.';
  if (!isListOf(body.days, DAYS) || !body.days.length) errors.days = 'Choose at least one study day.';
  if (!MINUTES.includes(body.minutes)) errors.minutes = 'Choose how long you study each day.';
  return errors;
}

const validateLevel = (level) => (LEVELS.includes(level) ? null : 'Choose your experience level.');

module.exports = { DAYS, MINUTES, validatePreferences, validateLevel };
