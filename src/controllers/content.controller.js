const content = require('../models/content.model');
const items = require('../models/content_item.model');
const activity = require('../models/activity.model');
const permissions = require('../models/permission.model');
const {
  CONTENT_TYPES,
  CONTENT_STATUSES,
  isContentType,
  isContentStatus,
  getTransitionProblem,
  permissionFor,
  canEdit,
} = require('../services/content_workflow.service');
const {
  MAX, validateStatusInput, cleanContent, validateContent, getSubmitProblems, validateSteps,
} = require('../validators/content.validator');
const { parseId } = require('../validators/common.validator');

const DECISIONS_SHOWN = 10;
const NOT_FOUND = 'Content not found.';
const CHANGED = 'Someone else changed this content. Reload the page and try again.';
const NOT_EDITABLE = 'Only drafts can be edited. Ask an administrator to send this content back first.';
const ACTIONS = { in_review: 'Submitted for review', published: 'Published content' };

// Sends 404 and returns null when the type in the URL is unknown
function typeOr404(req, res) {
  const { type } = req.params;
  if (isContentType(type)) return type;
  res.status(404).json({ message: 'Unknown content type.' });
  return null;
}

// Loads the content in the URL. Sends 404 and returns null when it does not exist.
async function itemOr404(req, res) {
  const type = typeOr404(req, res);
  if (!type) return null;
  const id = parseId(req.params.id);
  const item = id && (await items.find(type, id));
  if (!item) {
    res.status(404).json({ message: NOT_FOUND });
    return null;
  }
  return { type, item };
}

const log = (req, action, target) =>
  activity.record({ actorId: req.session.user.id, actorName: req.session.user.fullName, action, target, category: 'Content' });

// Problems found while saving become a normal 400 answer
async function trySave(res, save) {
  try {
    const result = await save();
    if (!result) res.status(409).json({ message: CHANGED });
    return result;
  } catch (error) {
    if (!error.inputErrors) throw error;
    res.status(400).json({ errors: error.inputErrors });
    return null;
  }
}

/* ---------- Lists ---------- */

// Counts per status for one type
async function countsForType(type) {
  const rows = await content.countByStatus(type);
  const counts = Object.fromEntries(CONTENT_STATUSES.map((status) => [status, 0]));
  rows.forEach((row) => { counts[row.status] = Number(row.total); });
  return { type, available: true, counts };
}

async function overview(req, res) {
  res.json({ types: await Promise.all(Object.keys(CONTENT_TYPES).map(countsForType)) });
}

async function listItems(req, res) {
  const { status } = req.query;
  if (status !== undefined && !isContentStatus(status)) {
    return res.status(400).json({ errors: { status: 'Choose a valid status.' } });
  }
  const type = typeOr404(req, res);
  if (type) res.json({ items: await content.findByStatus(type, status) });
}

// All types together, for the content table and the review queue
async function listAll(req, res) {
  res.json({ items: await content.findAll() });
}

async function listDecisions(req, res) {
  res.json({ decisions: await content.findDecisions(DECISIONS_SHOWN) });
}

async function showOptions(req, res) {
  res.json(await items.findOptions());
}

/* ---------- One item ---------- */

async function show(req, res) {
  const found = await itemOr404(req, res);
  if (!found) return;
  const { type, item } = found;
  const isDraft = item.status === 'draft';
  const [comment, choices, wasPublished] = await Promise.all([
    isDraft ? content.findSentBackComment(type, item.id) : null,
    type === 'path' ? items.findStepChoices(item.id) : undefined,
    isDraft ? content.wasPublished(type, item.id) : true,
  ]);
  res.json({
    item, comment, choices,
    canEdit: canEdit(item.status, req.session.user.role),
    canDelete: isDraft && !wasPublished,
  });
}

async function create(req, res) {
  const type = typeOr404(req, res);
  if (!type) return;
  const input = cleanContent(type, req.body);
  const errors = validateContent(type, input);
  if (Object.keys(errors).length) return res.status(400).json({ errors });

  const id = await trySave(res, () => items.save({ type, input, authorId: req.session.user.id }));
  if (!id) return;
  await log(req, 'Created content', input.title);
  res.status(201).json({ id, status: 'draft' });
}

async function update(req, res) {
  const found = await itemOr404(req, res);
  if (!found) return;
  const { type, item } = found;
  if (!canEdit(item.status, req.session.user.role)) return res.status(409).json({ message: NOT_EDITABLE });

  const input = cleanContent(type, req.body);
  // Content that is in review or live must stay complete
  const errors = { ...(item.status === 'draft' ? {} : getSubmitProblems(type, input)), ...validateContent(type, input) };
  if (Object.keys(errors).length) return res.status(400).json({ errors });

  if (!(await trySave(res, () => items.save({ type, id: item.id, status: item.status, input })))) return;
  await log(req, 'Edited content', input.title);
  res.json({ id: item.id, status: item.status });
}

async function remove(req, res) {
  const found = await itemOr404(req, res);
  if (!found) return;
  const { type, item } = found;
  // Students may have results for content that was live, so it is only unpublished, never deleted
  if (item.status !== 'draft' || (await content.wasPublished(type, item.id))) {
    return res.status(409).json({ message: 'Only drafts that were never published can be deleted.' });
  }
  try {
    if (!(await content.removeDraft(type, item.id))) return res.status(409).json({ message: CHANGED });
  } catch (error) {
    if (error.code !== 'ER_ROW_IS_REFERENCED_2') throw error;
    return res.status(409).json({ message: 'Students have results for this content, so it cannot be deleted.' });
  }
  await log(req, 'Deleted draft', item.title);
  res.json({ message: 'Draft deleted.' });
}

/* ---------- Review steps ---------- */

async function updateStatus(req, res) {
  const errors = validateStatusInput(req.body);
  if (Object.keys(errors).length) return res.status(400).json({ errors });
  const found = await itemOr404(req, res);
  if (!found) return;

  const { type, item } = found;
  const { user } = req.session;
  const from = item.status;
  const to = req.body.status;
  const problem = getTransitionProblem({ from, to, role: user.role });
  if (problem === 'invalid') {
    return res.status(409).json({ message: `Content cannot move from ${from} to ${to}.` });
  }
  if (problem === 'forbidden' || !(await permissions.findKeys(user.role)).includes(permissionFor(from, to))) {
    return res.status(403).json({ message: 'Your role cannot make this status change.' });
  }

  const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : '';
  const sendsBack = from === 'in_review' && to === 'draft';
  if (sendsBack && !comment) return res.status(400).json({ errors: { comment: 'Tell the author what to change.' } });
  if (comment.length > MAX.comment) return res.status(400).json({ errors: { comment: `Use at most ${MAX.comment} characters.` } });

  const missing = to === 'draft' ? {} : getSubmitProblems(type, item);
  if (Object.keys(missing).length) return res.status(400).json({ errors: missing });

  const changed = await content.changeStatus({ type, id: item.id, title: item.title, from, to, actorId: user.id, comment });
  if (!changed) return res.status(409).json({ message: CHANGED });
  await log(req, ACTIONS[to] ?? (sendsBack ? 'Sent back content' : 'Unpublished content'), item.title);
  res.json({ message: 'Status updated.', status: to });
}

/* ---------- Order of a learning path ---------- */

async function updateSteps(req, res) {
  req.params.type = 'path';
  const found = await itemOr404(req, res);
  if (!found) return;
  const { item } = found;
  if (!canEdit(item.status, req.session.user.role)) return res.status(409).json({ message: NOT_EDITABLE });

  const steps = req.body?.steps;
  const problem = validateSteps(steps, await items.findStepChoices(item.id));
  if (problem) return res.status(400).json({ errors: { steps: problem } });
  const incomplete = item.status === 'draft' ? {} : getSubmitProblems('path', { ...item, steps });
  if (Object.keys(incomplete).length) return res.status(400).json({ errors: incomplete });

  if (!(await trySave(res, () => items.saveSteps({ pathId: item.id, status: item.status, steps })))) return;
  await log(req, 'Updated path order', item.title);
  res.json({ message: 'Order saved.' });
}

module.exports = {
  overview, listItems, listAll, listDecisions, showOptions, show, create, update, remove, updateStatus, updateSteps,
};
