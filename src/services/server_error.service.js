// Logs the real error for developers and gives users a safe message (NFR-08, NFR-13)
function sendServerError(res, error) {
  console.error(error);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
}

module.exports = { sendServerError };
