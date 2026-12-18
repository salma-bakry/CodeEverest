const { levelFromXp, shouldAwardXp } = require('../src/services/xp.service');

describe('levelFromXp', () => {
  test('0 XP is level 1', () => {
    expect(levelFromXp(0)).toEqual({ level: 1, xpIntoLevel: 0, xpForNextLevel: 100 });
  });

  test('99 XP is still level 1, 100 XP is level 2', () => {
    expect(levelFromXp(99).level).toBe(1);
    expect(levelFromXp(100).level).toBe(2);
  });

  test('3450 XP is level 35 with 50 XP into it', () => {
    expect(levelFromXp(3450)).toEqual({ level: 35, xpIntoLevel: 50, xpForNextLevel: 100 });
  });

  test('negative or invalid XP is treated as 0', () => {
    expect(levelFromXp(-20).level).toBe(1);
    expect(levelFromXp(undefined).level).toBe(1);
  });
});

describe('shouldAwardXp', () => {
  test('awards XP only on the first pass', () => {
    expect(shouldAwardXp({ passedNow: true, alreadyPassedBefore: false })).toBe(true);
    expect(shouldAwardXp({ passedNow: true, alreadyPassedBefore: true })).toBe(false);
    expect(shouldAwardXp({ passedNow: false, alreadyPassedBefore: false })).toBe(false);
  });
});