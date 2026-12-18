const { sendServerError } = require('../services/server_error.service');

// Unknown /api addresses answer with JSON, not an HTML page
function apiNotFound(req, res) {
  res.status(404).json({ message: 'Not found.' });
}

// Last stop for every error. Express 5 also sends rejected async handlers here.
function handleErrors(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'The request is not valid JSON.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'That is too long to send.' });
  sendServerError(res, error);
}

module.exports = { apiNotFound, handleErrors };
