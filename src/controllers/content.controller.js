const content = require('../models/content.model');
const {
  CONTENT_TYPES,
  CONTENT_STATUSES,
  isContentType,
  isContentStatus,
  getTransitionProblem,
} = require('../services/content_workflow.service');
const { validateStatusInput } = require('../validators/content.validator');
const { parseId } = require('../validators/common.validator');
const { sendServerError } = require('../services/server_error.service');

// Returns the table name for a content type.
// Sends 404 and returns null when the type is unknown or its table is not created yet.
async function readyTableFor(type, res) {
  if (!isContentType(type)) {
    res.status(404).json({ message: 'Unknown content type.' });
    return null;
  }
  const table = CONTENT_TYPES[type];
  if (!(await content.tableExists(table))) {
    res.status(404).json({ message: 'This content type is not set up yet.' });
    return null;
  }
  return table;
}

// Counts per status for one type. Missing tables are reported, not treated as errors.
async function countsForType(type) {
  const table = CONTENT_TYPES[type];
  if (!(await content.tableExists(table))) return { type, available: false, counts: {} };

  const rows = await content.countByStatus(table);
  const counts = Object.fromEntries(CONTENT_STATUSES.map((status) => [status, 0]));
  rows.forEach((row) => { counts[row.status] = Number(row.total); });
  return { type, available: true, counts };
}

async function overview(req, res) {
  try {
    const types = await Promise.all(Object.keys(CONTENT_TYPES).map((type) => countsForType(type)));
    res.json({ types });
  } catch (error) {
    sendServerError(res, error);
  }
}

async function listItems(req, res) {
  const status = req.query.status;
  if (status !== undefined && !isContentStatus(status)) {
    return res.status(400).json({ errors: { status: 'Choose a valid status.' } });
  }

  try {
    const table = await readyTableFor(req.params.type, res);
    if (!table) return;
    res.json({ items: await content.findByStatus(table, status) });
  } catch (error) {
    sendServerError(res, error);
  }
}

async function updateStatus(req, res) {
  const errors = validateStatusInput(req.body);
  if (Object.keys(errors).length) return res.status(400).json({ errors });

  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ message: 'Content not found.' });

  try {
    const table = await readyTableFor(req.params.type, res);
    if (!table) return;

    const from = await content.findStatus(table, id);
    if (!from) return res.status(404).json({ message: 'Content not found.' });

    const to = req.body.status;
    const problem = getTransitionProblem({ from, to, role: req.session.user.role });
    if (problem === 'invalid') {
      return res.status(409).json({ message: `Content cannot move from ${from} to ${to}.` });
    }
    if (problem === 'forbidden') {
      return res.status(403).json({ message: 'Your role cannot make this status change.' });
    }

    await content.updateStatus(table, id, to);
    res.json({ message: 'Status updated.', status: to });
  } catch (error) {
    sendServerError(res, error);
  }
}

module.exports = { overview, listItems, updateStatus };
