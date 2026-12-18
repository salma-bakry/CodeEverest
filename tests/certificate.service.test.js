const { canIssueCertificate } = require('../src/services/certificate.service');

describe('canIssueCertificate', () => {
  test('allowed when every checkpoint is completed', () => {
    expect(canIssueCertificate({ totalCheckpoints: 20, completedCheckpoints: 20 })).toBe(true);
  });

  test('not allowed when the path is only partly done', () => {
    expect(canIssueCertificate({ totalCheckpoints: 20, completedCheckpoints: 19 })).toBe(false);
  });

  test('not allowed for a path with no checkpoints', () => {
    expect(canIssueCertificate({ totalCheckpoints: 0, completedCheckpoints: 0 })).toBe(false);
  });
});