// Safety rules for administrators managing accounts.
// Both rules are enforced on the server, so a hand-made request cannot skip them.

// True when the admin is acting on their own account.
// Used for both "deactivate" and "delete": an admin cannot do either to themselves.
function canDeactivate(actorId, targetId) {
  return Number(actorId) !== Number(targetId);
}

// Removing the administrator role is blocked when it would leave no administrator
function canRemoveAdminRole(currentRole, newRole, administratorCount) {
  const removesAdminRole = currentRole === 'administrator' && newRole !== 'administrator';
  return !removesAdminRole || administratorCount > 1;
}

module.exports = { canDeactivate, canRemoveAdminRole };
