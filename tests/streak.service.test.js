const { updateStreak } = require('../src/services/streak.service');

describe('updateStreak', () => {
  test('first ever activity starts a streak of 1', () => {
    expect(updateStreak({}, '2026-12-18')).toEqual({
      currentStreak: 1, longestStreak: 1, lastActivityDate: '2026-12-18',
    });
  });

  test('activity on the next day adds 1', () => {
    const state = { currentStreak: 3, longestStreak: 5, lastActivityDate: '2026-12-17' };
    expect(updateStreak(state, '2026-12-18').currentStreak).toBe(4);
  });

  test('activity twice on the same day changes nothing', () => {
    const state = { currentStreak: 3, longestStreak: 5, lastActivityDate: '2026-12-18' };
    expect(updateStreak(state, '2026-12-18')).toEqual(state);
  });

  test('missing a day resets the current streak to 1 but keeps the longest', () => {
    const state = { currentStreak: 6, longestStreak: 6, lastActivityDate: '2026-12-15' };
    expect(updateStreak(state, '2026-12-18')).toEqual({
      currentStreak: 1, longestStreak: 6, lastActivityDate: '2026-12-18',
    });
  });

  test('longest streak grows when the current one beats it', () => {
    const state = { currentStreak: 5, longestStreak: 5, lastActivityDate: '2026-12-17' };
    expect(updateStreak(state, '2026-12-18').longestStreak).toBe(6);
  });

  test('works across a month boundary', () => {
    const state = { currentStreak: 2, longestStreak: 2, lastActivityDate: '2026-11-30' };
    expect(updateStreak(state, '2026-12-01').currentStreak).toBe(3);
  });
});