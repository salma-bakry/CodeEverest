const express = require('express');
const { requireRole, requirePermission } = require('../middleware/auth');
const { ROLES } = require('../config/roles');
const users = require('../controllers/admin_users.controller');
const reports = require('../controllers/admin_reports.controller');
const permissions = require('../controllers/admin_permissions.controller');

// Everything under /api/admin is for administrators only, and each part needs its permission
const router = express.Router();
router.use(requireRole(ROLES.ADMIN));

const manageUsers = requirePermission('manage-users');
router.get('/users', manageUsers, users.list);
router.post('/users', manageUsers, users.create);
router.put('/users/:id', manageUsers, users.update);
router.post('/users/:id/reset-password', manageUsers, users.resetPassword);
router.put('/users/:id/status', manageUsers, users.updateStatus);
router.put('/users/:id/role', requirePermission('manage-roles'), users.updateRole);
router.delete('/users/:id', manageUsers, users.remove);

router.get('/permissions', requirePermission('manage-roles'), permissions.list);
router.put('/permissions', requirePermission('manage-roles'), permissions.update);

router.get('/stats', requirePermission('view-stats'), reports.stats);
router.get('/dashboard', requirePermission('view-stats'), reports.dashboard);
router.get('/activity', requirePermission('activity'), reports.listActivity);

router.get('/reports', requirePermission('reports'), reports.listExports);
router.post('/reports', requirePermission('reports'), reports.createExport);
router.get('/reports/export.csv', requirePermission('reports'), reports.exportUsers);
router.get('/reports/:id/download', requirePermission('reports'), reports.downloadExport);

module.exports = router;
