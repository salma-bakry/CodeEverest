const content = require('../models/content.model');
const items = require('../models/content_item.model');
const changes = require('../models/content_change.model');
const activity = require('../models/activity.model');
const permissions = require('../models/permission.model');
const {
  CONTENT_TYPES,
  CONTENT_STATUSES,
  isContentType,
  isContentStatus,
  getTransitionProblem,
  permissionFor,
  editMode,
  deleteMode,
} = require('../services/content_workflow.service');
const {
  MAX, validateStatusInput, cleanContent, validateContent, getSubmitProblems, getPublishProblems, validateSteps,
} = require('../validators/content.validator');
const { parseId } = require('../validators/common.validator');
const { ROLES } = require('../config/roles');

const DECISIONS_SHOWN = 10;
const NOT_FOUND = 'Content not found.';
const CHANGED = 'Someone else changed this content. Reload the page and try again.';
const WAITING_ADMIN = 'A request of the author is waiting for this content. Approve it or send it back first.';
const WAITING_AUTHOR = 'A request for this content is open. Withdraw it first.';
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

const isAdmin = (req) => req.session.user.role === ROLES.ADMIN;
const isEmpty = (errors) => Object.keys(errors).length === 0;
const keyOf = (step) => `${step.type}:${step.id}`;

// Loads the content in the URL with its open request, if there is one
async function itemWithChange(req, res) {
  const found = await itemOr404(req, res);
  return found && { ...found, change: await changes.findOpen(found.type, found.item.id) };
}

// What the content looks like when the request is approved.
// Steps that were added to the path after the author sent the request stay at the end.
function withChange(item, change, choices) {
  const { input, steps, baseSteps = [] } = change.data;
  const next = { ...item, ...input };
  if (input?.taskChecks) next.taskChecks = input.taskChecks.join('\n');
  if (steps) {
    const known = new Map([...choices, ...item.steps].map((step) => [keyOf(step), step]));
    const chosen = steps.filter((step) => known.has(keyOf(step)));
    const seen = new Set([...baseSteps, ...steps.map(keyOf)]);
    next.steps = [
      ...chosen.map((step) => ({ ...known.get(keyOf(step)), milestone: step.milestone === true })),
      ...item.steps.filter((step) => !seen.has(keyOf(step))),
    ];
  }
  return next;
}

// Saves a request of an author for content that is live
async function ask(req, res, { type, item, change, action, data }) {
  const sent = await changes.request({ type, item, action, data, authorId: req.session.user.id });
  if (!sent) return res.status(409).json({ message: CHANGED });
  if (change?.state !== 'pending') await log(req, action === 'delete' ? 'Asked to delete content' : 'Asked to change content', item.title);
  res.status(202).json({ id: item.id, status: item.status, waiting: true });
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
  const [changesWaiting, ...types] = await Promise.all([changes.countPending(), ...Object.keys(CONTENT_TYPES).map(countsForType)]);
  res.json({ types, changesWaiting });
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
  const lists = await Promise.all([content.findDecisions(DECISIONS_SHOWN), changes.findDecisions(DECISIONS_SHOWN)]);
  res.json({ decisions: lists.flat().sort((a, b) => b.createdAt - a.createdAt).slice(0, DECISIONS_SHOWN) });
}

async function showOptions(req, res) {
  res.json(await items.findOptions());
}

/* ---------- One item ---------- */

async function show(req, res) {
  const found = await itemOr404(req, res);
  if (!found) return;
  const { type, item } = found;
  const { role } = req.session.user;
  const [comment, choices, wasPublished, change] = await Promise.all([
    item.status === 'draft' ? content.findSentBackComment(type, item.id) : null,
    type === 'path' ? items.findStepChoices(item.id) : undefined,
    content.wasPublished(type, item.id),
    changes.findOpen(type, item.id),
  ]);
  // Administrators decide a waiting request first. Authors may still change their edit, but not a deletion.
  const blocked = isAdmin(req) ? change?.state === 'pending' : change?.action === 'delete';
  const { data, ...request } = change ?? {};
  res.json({
    item, comment, choices,
    change: change && { ...request, item: change.action === 'edit' ? withChange(item, change, choices) : null },
    editMode: blocked ? null : editMode(item.status, role),
    deleteMode: change && (blocked || !isAdmin(req)) ? null : deleteMode(item.status, role, wasPublished),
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
  const found = await itemWithChange(req, res);
  if (!found) return;
  const { type, item, change } = found;
  if (change && isAdmin(req) && change.state === 'pending') return res.status(409).json({ message: WAITING_ADMIN });
  if (change && !isAdmin(req) && change.action === 'delete') return res.status(409).json({ message: WAITING_AUTHOR });

  const input = cleanContent(type, req.body);
  // Content that is in review or live must stay complete
  const errors = { ...(item.status === 'draft' ? {} : getSubmitProblems(type, input)), ...validateContent(type, input) };
  if (!isEmpty(errors)) return res.status(400).json({ errors });

  if (editMode(item.status, req.session.user.role) === 'approval') {
    if (!change && JSON.stringify(cleanContent(type, item)) === JSON.stringify(input)) {
      return res.status(400).json({ message: 'You have not changed anything yet.' });
    }
    if (!(await trySave(res, () => items.trySaving({ type, id: item.id, status: item.status, input })))) return;
    return ask(req, res, { type, item, change, action: 'edit', data: { ...change?.data, input } });
  }

  if (!(await trySave(res, () => items.save({ type, id: item.id, status: item.status, input })))) return;
  // An older request for content that is a draft again: its text has just been saved
  if (change && !isAdmin(req)) await changes.withdraw(change.id);
  await log(req, 'Edited content', input.title);
  res.json({ id: item.id, status: item.status });
}

async function remove(req, res) {
  const found = await itemWithChange(req, res);
  if (!found) return;
  const { type, item, change } = found;
  if (change && (!isAdmin(req) || change.state === 'pending')) {
    return res.status(409).json({ message: isAdmin(req) ? WAITING_ADMIN : WAITING_AUTHOR });
  }
  const { user } = req.session;
  const wasPublished = await content.wasPublished(type, item.id);
  if (deleteMode(item.status, user.role, wasPublished) === 'approval') {
    return ask(req, res, { type, item, change, action: 'delete', data: {} });
  }
  if (!(await items.remove({ type, item, userId: user.id }))) return res.status(409).json({ message: CHANGED });
  await log(req, wasPublished || item.status === 'published' ? 'Deleted content' : 'Deleted draft', item.title);
  res.json({ message: 'Deleted.' });
}

/* ---------- Requests to change live content ---------- */

// Sends 404 and returns null when the request is gone
async function changeOr404(req, res) {
  const id = parseId(req.params.id);
  const change = id && (await changes.findOpenById(id));
  if (!change) res.status(404).json({ message: 'This request is already closed. Reload the page.' });
  return change || null;
}

// body: { decision: 'approved' | 'sent_back', version, comment }
async function decideChange(req, res) {
  const { decision, version } = req.body ?? {};
  if (!['approved', 'sent_back'].includes(decision) || !Number.isInteger(version)) {
    return res.status(400).json({ message: 'Choose whether to approve the request or send it back.' });
  }
  const { user } = req.session;
  const approves = decision === 'approved';
  if (!(await permissions.findKeys(user.role)).includes(approves ? 'publish' : 'approve')) {
    return res.status(403).json({ message: 'You do not have permission.' });
  }
  const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : '';
  if (!approves && !comment) return res.status(400).json({ errors: { comment: 'Tell the author what to change.' } });
  if (comment.length > MAX.comment) return res.status(400).json({ errors: { comment: `Use at most ${MAX.comment} characters.` } });

  const change = await changeOr404(req, res);
  if (!change) return;
  const { type, contentId, action } = change;
  const item = await items.find(type, contentId);
  if (!item) return res.status(404).json({ message: NOT_FOUND });

  let apply;
  if (approves && action === 'delete') apply = (connection) => items.applyDelete(connection, type, contentId);
  if (approves && action === 'edit') {
    const { input, steps } = change.data;
    const choices = type === 'path' ? await items.findStepChoices(contentId) : undefined;
    const next = withChange(item, change, choices);
    // The content may have changed since the author sent this, so everything is checked again
    const stepsProblem = steps ? validateSteps(next.steps, choices) : null;
    const errors = {
      ...(item.status === 'published' ? getPublishProblems : getSubmitProblems)(type, next),
      ...(input ? validateContent(type, input) : {}),
      ...(stepsProblem ? { steps: stepsProblem } : {}),
    };
    if (!isEmpty(errors)) return res.status(400).json({ errors });
    apply = async (connection) => {
      if (input) await items.applyInput(connection, type, contentId, input);
      if (steps) await items.applySteps(connection, contentId, next.steps);
    };
  }

  const decided = await trySave(res, () => changes.decide(
    { change, status: item.status, version, state: decision, comment: comment || null, userId: user.id }, apply));
  if (!decided) return;
  const what = action === 'delete' ? 'deletion' : 'change';
  await log(req, approves ? `Approved ${what}` : `Sent back ${what}`, change.title);
  res.json({ message: approves ? 'Approved.' : 'Sent back.' });
}

async function withdrawChange(req, res) {
  const change = await changeOr404(req, res);
  if (!change) return;
  if (!(await changes.withdraw(change.id))) return res.status(409).json({ message: CHANGED });
  await log(req, 'Withdrew a request', change.title);
  res.json({ message: 'Request withdrawn.' });
}

/* ---------- Review steps ---------- */

async function updateStatus(req, res) {
  const errors = validateStatusInput(req.body);
  if (Object.keys(errors).length) return res.status(400).json({ errors });
  const found = await itemWithChange(req, res);
  if (!found) return;

  const { type, item, change } = found;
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

  if (change?.state === 'pending') return res.status(409).json({ message: isAdmin(req) ? WAITING_ADMIN : WAITING_AUTHOR });

  const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : '';
  const sendsBack = from === 'in_review' && to === 'draft';
  if (sendsBack && !comment) return res.status(400).json({ errors: { comment: 'Tell the author what to change.' } });
  if (comment.length > MAX.comment) return res.status(400).json({ errors: { comment: `Use at most ${MAX.comment} characters.` } });

  let missing = {};
  if (to === 'in_review') missing = getSubmitProblems(type, item);
  if (to === 'published') missing = getPublishProblems(type, item);
  if (Object.keys(missing).length) return res.status(400).json({ errors: missing });

  const changed = await content.changeStatus({ type, id: item.id, title: item.title, from, to, actorId: user.id, comment });
  if (!changed) return res.status(409).json({ message: CHANGED });
  await log(req, ACTIONS[to] ?? (sendsBack ? 'Sent back content' : 'Unpublished content'), item.title);
  res.json({ message: 'Status updated.', status: to });
}

/* ---------- Order of a learning path ---------- */

async function updateSteps(req, res) {
  req.params.type = 'path';
  const found = await itemWithChange(req, res);
  if (!found) return;
  const { type, item, change } = found;
  if (change && isAdmin(req) && change.state === 'pending') return res.status(409).json({ message: WAITING_ADMIN });
  if (change && !isAdmin(req) && change.action === 'delete') return res.status(409).json({ message: WAITING_AUTHOR });

  const choices = await items.findStepChoices(item.id);
  const problem = validateSteps(req.body?.steps, choices);
  if (problem) return res.status(400).json({ errors: { steps: problem } });
  const steps = req.body.steps.map((step) => ({ type: step.type, id: step.id, milestone: step.milestone === true }));
  if (item.status === 'published') {
    const statusOf = new Map(choices.map((choice) => [keyOf(choice), choice.status]));
    const incomplete = getPublishProblems('path', { ...item, steps: steps.map((step) => ({ ...step, status: statusOf.get(keyOf(step)) })) });
    if (!isEmpty(incomplete)) return res.status(400).json({ errors: incomplete });
  }
  if (editMode(item.status, req.session.user.role) === 'approval') {
    return ask(req, res, { type, item, change, action: 'edit', data: { ...change?.data, steps, baseSteps: item.steps.map(keyOf) } });
  }

  if (!(await trySave(res, () => items.saveSteps({ pathId: item.id, status: item.status, steps })))) return;
  await log(req, 'Updated path order', item.title);
  res.json({ message: 'Order saved.' });
}

module.exports = {
  overview, listItems, listAll, listDecisions, showOptions, show, create, update, remove, updateStatus, updateSteps,
  decideChange, withdrawChange,
};
