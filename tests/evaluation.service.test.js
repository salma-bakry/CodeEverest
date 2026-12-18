const { evaluateTestResults } = require('../src/services/evaluation.service');

const cases = [
  { id: 1, expected_output: 'Hello, World' },
  { id: 2, expected_output: 'Hello, ' },
];

describe('evaluateTestResults', () => {
  test('all outputs match, so the challenge passes', () => {
    const outputs = [
      { testCaseId: 1, actualOutput: 'Hello, World' },
      { testCaseId: 2, actualOutput: 'Hello, ' },
    ];
    expect(evaluateTestResults(cases, outputs)).toMatchObject({ passedTests: 2, totalTests: 2, passed: true });
  });

  test('one wrong output fails the challenge', () => {
    const outputs = [
      { testCaseId: 1, actualOutput: 'Hello, World' },
      { testCaseId: 2, actualOutput: 'Hello,' },
    ];
    expect(evaluateTestResults(cases, outputs)).toMatchObject({ passedTests: 1, passed: false });
  });

  test('a missing output counts as failed', () => {
    const outputs = [{ testCaseId: 1, actualOutput: 'Hello, World' }];
    expect(evaluateTestResults(cases, outputs).passedTests).toBe(1);
  });

  test('numbers are compared as text', () => {
    const result = evaluateTestResults([{ id: 5, expected_output: '10' }], [{ testCaseId: 5, actualOutput: 10 }]);
    expect(result.passed).toBe(true);
  });

  test('a challenge with no test cases never passes', () => {
    expect(evaluateTestResults([], []).passed).toBe(false);
  });
});