// The reports an administrator can export, with the columns of each CSV file
const columns = (headers) => Object.entries(headers).map(([key, header]) => ({ header, key }));

const REPORTS = Object.freeze({
  progress: {
    name: 'Learner progress summary',
    columns: columns({
      id: 'ID', fullName: 'Full name', email: 'Email', path: 'Learning path', lessons: 'Lessons completed in period',
      xp: 'XP earned in period', totalXp: 'Total XP', longestStreak: 'Longest streak (days)', lastDay: 'Last study day',
    }),
  },
  quiz: {
    name: 'Quiz results',
    columns: columns({
      id: 'ID', title: 'Quiz', path: 'Learning path', attempts: 'Attempts', learners: 'Learners',
      average: 'Average score (%)', passRate: 'Pass rate (%)',
    }),
  },
  content: {
    name: 'Content approval status',
    columns: columns({
      type: 'Type', id: 'ID', title: 'Title', path: 'Learning path', status: 'Status', author: 'Author', updatedAt: 'Updated at',
    }),
  },
  users: {
    name: 'User accounts and roles',
    columns: columns({
      id: 'ID', fullName: 'Full name', email: 'Email', role: 'Role', status: 'Status', createdAt: 'Created at',
    }),
  },
  activity: {
    name: 'Platform activity',
    columns: columns({
      createdAt: 'Time', actor: 'User', action: 'Action', target: 'Target', category: 'Category',
    }),
  },
});

const PERIODS = Object.freeze(['7', '30', '90', 'year']);

// The first moment of a period that ends at `end`
function periodStart(period, end = new Date()) {
  if (period === 'year') return new Date(end.getFullYear(), 0, 1);
  const start = new Date(end);
  start.setDate(start.getDate() - Number(period));
  return start;
}

module.exports = { REPORTS, PERIODS, periodStart };
