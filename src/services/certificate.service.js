// A certificate is only issued when the whole learning path is complete (NFR-39).
function canIssueCertificate({ totalCheckpoints, completedCheckpoints }) {
  return totalCheckpoints > 0 && completedCheckpoints >= totalCheckpoints;
}

module.exports = { canIssueCertificate };