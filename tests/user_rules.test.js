const { canDeactivate, canRemoveAdminRole } = require('../src/services/user_rules.service');

describe('user_rules.service', () => {
  test('M5-UT-01 admin cannot deactivate or delete own account', () => {
    expect(canDeactivate(7, 7)).toBe(false);
  });

  test('M5-UT-02 admin can deactivate another account', () => {
    expect(canDeactivate(7, 8)).toBe(true);
  });

  test('M5-UT-03 compares ids of different types (string "7" vs number 7)', () => {
    expect(canDeactivate('7', 7)).toBe(false);
  });

  test('M5-UT-04 last administrator cannot lose the administrator role', () => {
    expect(canRemoveAdminRole('administrator', 'student', 1)).toBe(false);
  });

  test('M5-UT-05 administrator role can be removed when another administrator exists', () => {
    expect(canRemoveAdminRole('administrator', 'content_author', 2)).toBe(true);
  });

  test('M5-UT-06 changing a non-admin role is always allowed', () => {
    expect(canRemoveAdminRole('student', 'content_author', 1)).toBe(true);
  });
});
