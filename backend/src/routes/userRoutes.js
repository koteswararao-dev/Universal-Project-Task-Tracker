const express = require('express');
const userController = require('../controllers/userController');
const miscController = require('../controllers/miscController');
const {
  authenticate,
  authorizePermissions,
  authorizeRoles,
} = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createUserRules, idParam } = require('../validators');
const { ROLES } = require('../constants');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorizePermissions('users.manage', 'project_users.add', 'tasks.assign', 'tasks.create'),
  userController.list
);
router.post(
  '/',
  authorizePermissions('users.manage', 'project_users.add'),
  createUserRules,
  validate,
  userController.create
);
router.put(
  '/:id',
  authorizePermissions('users.manage'),
  idParam,
  validate,
  userController.update
);
router.post(
  '/:id/reset-password',
  authorizePermissions('users.reset_password'),
  userController.resetPassword
);
router.get('/roles/list', authorizePermissions('roles.manage', 'users.manage'), userController.roles);
router.get(
  '/permissions/list',
  authorizeRoles(ROLES.SUPER_ADMIN),
  userController.permissions
);

module.exports = router;
