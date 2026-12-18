const permissions = require('../models/permission.model');
const activity = require('../models/activity.model');
const { ROLES } = require('../config/roles');
const { canChange } = require('../services/permission_rules.service');

const EDITABLE_ROLES = [ROLES.ADMIN, ROLES.AUTHOR];

async function list(req, res) {
  const all = await permissions.findAll();
  res.json({
    permissions: all.map((permission) => ({
      ...permission,
      canChange: EDITABLE_ROLES.filter((role) => canChange(permission, role)),
    })),
  });
}

// body: { changes: [{ key, role, allowed }] }
async function update(req, res) {
  const changes = req.body?.changes;
  const all = new Map((await permissions.findAll()).map((permission) => [permission.key, permission]));
  const isValid = (change) =>
    all.has(change?.key) && typeof change.allowed === 'boolean' && canChange(all.get(change.key), change.role);
  if (!Array.isArray(changes) || !changes.length || changes.length > 50 || !changes.every(isValid)) {
    return res.status(400).json({ message: 'One of these permissions cannot be changed.' });
  }

  await permissions.saveChanges(changes);
  const { user } = req.session;
  for (const { key, role, allowed } of changes) {
    await activity.record({
      actorId: user.id, actorName: user.fullName, category: 'Access',
      action: allowed ? 'Added permission' : 'Removed permission',
      target: `${all.get(key).label} (${role === ROLES.ADMIN ? 'Administrator' : 'Content Author'})`,
    });
  }
  res.json({ message: 'Permissions saved.' });
}

module.exports = { list, update };
