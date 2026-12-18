// testCases: rows from the database [{ id, expected_output }]
// outputs:   what the browser got, [{ testCaseId, actualOutput }]
function evaluateTestResults(testCases, outputs) {
  const actualById = new Map(outputs.map((o) => [o.testCaseId, o.actualOutput]));

  const details = testCases.map((testCase) => {
    const actual = actualById.get(testCase.id);
    // Exact match: a missing output fails, and so does a different space at the end.
    const passed = actual !== undefined && String(actual) === testCase.expected_output;
    return { testCaseId: testCase.id, passed };
  });

  const passedTests = details.filter((d) => d.passed).length;
  return {
    passedTests,
    totalTests: testCases.length,
    passed: testCases.length > 0 && passedTests === testCases.length,
    details,
  };
}

module.exports = { evaluateTestResults };