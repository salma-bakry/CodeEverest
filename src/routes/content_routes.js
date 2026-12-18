const express = require('express');
const { requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/roles');
const content = require('../controllers/content.controller');

// Administrators and content authors can manage content (the controller checks each status step)
const router = express.Router();
const contentRoles = requireRole(ROLES.ADMIN, ROLES.AUTHOR);

// "overview" must come before "/:type" so it is not read as a type name
router.get('/overview', contentRoles, content.overview);
router.get('/:type', contentRoles, content.listItems);
router.put('/:type/:id/status', contentRoles, content.updateStatus);

module.exports = router;
