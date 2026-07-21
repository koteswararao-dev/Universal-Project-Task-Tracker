const express = require('express');
const csvController = require('../controllers/csvController');
const { authenticate, authorizePermissions, authorizeRoles } = require('../middleware/auth');
const { csvUpload } = require('../middleware/upload');
const { ROLES } = require('../constants');

const router = express.Router();

router.use(authenticate);

router.get('/mappable-fields', csvController.mappableFields);

router.post(
  '/upload',
  authorizeRoles(ROLES.SUPER_ADMIN),
  authorizePermissions('csv.upload'),
  csvUpload.single('file'),
  csvController.upload
);

// Project Admin can import additional CSV into their project
router.post(
  '/projects/:projectId/upload',
  authorizePermissions('csv.upload'),
  csvUpload.single('file'),
  csvController.upload
);

router.get('/projects/:projectId', authorizePermissions('csv.upload'), csvController.list);
router.get('/:id', csvController.get);
router.post('/:id/map', authorizePermissions('csv.upload'), csvController.map);
router.post('/:id/validate', authorizePermissions('csv.upload'), csvController.validate);
router.post('/:id/import', authorizePermissions('csv.upload'), csvController.import);

module.exports = router;
