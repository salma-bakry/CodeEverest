const express = require('express');
const { requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/roles');
const users = require('../controllers/admin_users.controller');
const reports = require('../controllers/admin_reports.controller');

// Everything under /api/admin is for administrators only
const router = express.Router();
const adminOnly = requireRole(ROLES.ADMIN);

router.get('/users', adminOnly, users.list);
router.post('/users', adminOnly, users.create);
router.put('/users/:id', adminOnly, users.update);
router.post('/users/:id/reset-password', adminOnly, users.resetPassword);
router.put('/users/:id/status', adminOnly, users.updateStatus);
router.put('/users/:id/role', adminOnly, users.updateRole);
router.delete('/users/:id', adminOnly, users.remove);

router.get('/stats', adminOnly, reports.stats);
router.get('/reports/export.csv', adminOnly, reports.exportUsers);

module.exports = router;
