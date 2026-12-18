const {
  isContentType,
  isContentStatus,
  getTransitionProblem,
} = require('../src/services/content_workflow.service');
const { validateStatusInput } = require('../src/validators/content.validator');

describe('content_workflow.service', () => {
  test('M5-UT-25 only the known content types are accepted', () => {
    expect(isContentType('lesson')).toBe(true);
    expect(isContentType('lessons; DROP TABLE users')).toBe(false);
    expect(isContentType('__proto__')).toBe(false);
  });

  test('M5-UT-26 status must be draft, in_review or published', () => {
    expect(isContentStatus('in_review')).toBe(true);
    expect(isContentStatus('approved')).toBe(false);
  });

  test('M5-UT-27 author can submit a draft for review', () => {
    expect(getTransitionProblem({ from: 'draft', to: 'in_review', role: 'content_author' })).toBeNull();
  });

  test('M5-UT-28 author cannot publish content', () => {
    expect(getTransitionProblem({ from: 'in_review', to: 'published', role: 'content_author' })).toBe('forbidden');
  });

  test('M5-UT-29 administrator can publish content that is in review', () => {
    expect(getTransitionProblem({ from: 'in_review', to: 'published', role: 'administrator' })).toBeNull();
  });

  test('M5-UT-30 a draft cannot jump straight to published (invalid step)', () => {
    expect(getTransitionProblem({ from: 'draft', to: 'published', role: 'administrator' })).toBe('invalid');
  });

  test('M5-UT-31 a status change to the same status is invalid', () => {
    expect(getTransitionProblem({ from: 'draft', to: 'draft', role: 'administrator' })).toBe('invalid');
  });

  test('M5-UT-32 status input with an unknown value returns an error', () => {
    expect(validateStatusInput({ status: 'approved' })).toHaveProperty('status');
    expect(validateStatusInput({ status: 'published' })).toEqual({});
  });
});
