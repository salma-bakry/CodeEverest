// Days such as "2026-01-31", in the time zone of the server (set TZ to change it)
function dayKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function daysFromNow(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date;
}

// The last Monday at 00:00 (today when today is a Monday)
function startOfWeek() {
  const date = new Date();
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  date.setHours(0, 0, 0, 0);
  return date;
}

module.exports = { dayKey, daysFromNow, startOfWeek };
