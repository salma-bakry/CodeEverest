const express = require('express');
const { requireRole, requirePermission } = require('../middleware/auth');
const { ROLES } = require('../config/roles');
const content = require('../controllers/content.controller');

// Administrators and content authors can manage content (the controller checks each status step)
const router = express.Router();
router.use(requireRole(ROLES.ADMIN, ROLES.AUTHOR));
const canWrite = requirePermission((req) => (req.params.type === 'path' ? 'paths' : 'create'));

// Fixed names must come before "/:type" so they are not read as a type name
router.get('/overview', content.overview);
router.get('/items', content.listAll);
router.get('/decisions', content.listDecisions);
router.get('/options', content.showOptions);
// Requests of authors to change published content
router.put('/changes/:id', content.decideChange);
router.delete('/changes/:id', requirePermission('submit'), content.withdrawChange);
router.put('/path/:id/steps', requirePermission('paths'), content.updateSteps);

router.get('/:type', content.listItems);
router.post('/:type', canWrite, content.create);
router.get('/:type/:id', content.show);
router.put('/:type/:id', canWrite, content.update);
router.delete('/:type/:id', canWrite, content.remove);
router.put('/:type/:id/status', content.updateStatus);

module.exports = router;
