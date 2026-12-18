const {
  cleanUserInput,
  validateUserInput,
  validatePassword,
  validateRoleName,
  validateActiveFlag,
} = require('../src/validators/user_admin.validator');
const { parseId } = require('../src/validators/common.validator');

const VALID = {
  fullName: 'Sara Hassan',
  email: 'sara@example.com',
  password: 'Password123',
  role: 'student',
};

describe('user_admin.validator', () => {
  test('M5-UT-17 accepts a complete valid new user', () => {
    expect(validateUserInput(cleanUserInput(VALID), { requirePassword: true })).toEqual({});
  });

  test('M5-UT-18 trims names and lowercases emails before checking', () => {
    const cleaned = cleanUserInput({ ...VALID, fullName: '  Sara  ', email: '  SARA@Example.COM ' });
    expect(cleaned.fullName).toBe('Sara');
    expect(cleaned.email).toBe('sara@example.com');
  });

  test('M5-UT-19 rejects an invalid email and a name that is too short', () => {
    const errors = validateUserInput(
      cleanUserInput({ ...VALID, fullName: 'A', email: 'not-an-email' }),
      { requirePassword: true }
    );
    expect(Object.keys(errors).sort()).toEqual(['email', 'fullName']);
  });

  test('M5-UT-20 a password of 7 characters is rejected and 8 is accepted', () => {
    expect(validatePassword('1234567')).not.toBeNull();
    expect(validatePassword('12345678')).toBeNull();
  });

  test('M5-UT-21 password is required when creating but not when editing a name', () => {
    const noPassword = cleanUserInput({ ...VALID, password: '' });
    expect(validateUserInput(noPassword, { requirePassword: true }).password).toBeDefined();
    expect(validateUserInput(noPassword, { requirePassword: false })).toEqual({});
  });

  test('M5-UT-22 only the three role names are accepted', () => {
    expect(validateRoleName('administrator')).toBeNull();
    expect(validateRoleName('Admin')).not.toBeNull();
  });

  test('M5-UT-23 isActive must be a real boolean', () => {
    expect(validateActiveFlag(false)).toBeNull();
    expect(validateActiveFlag('false')).not.toBeNull();
  });

  test('M5-UT-24 URL ids must be positive whole numbers', () => {
    expect(parseId('12')).toBe(12);
    expect(parseId('1.5')).toBeNull();
    expect(parseId('-3')).toBeNull();
    expect(parseId('abc')).toBeNull();
  });
});
