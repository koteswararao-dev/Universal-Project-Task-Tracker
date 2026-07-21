const express = require('express');
const projectController = require('../controllers/projectController');
const teamController = require('../controllers/teamController');
const { authenticate, authorizeRoles, authorizePermissions } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createProjectRules, idParam } = require('../validators');
const { ROLES } = require('../constants');

const router = express.Router();

router.use(authenticate);

router.get('/', projectController.list);
router.get('/:id', idParam, validate, projectController.get);

// Super Admin OR Project Admin can create projects
router.post(
  '/',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.PROJECT_ADMIN),
  createProjectRules,
  validate,
  projectController.create
);

router.put(
  '/:id',
  authorizePermissions('projects.update', 'tasks.create'),
  idParam,
  validate,
  projectController.update
);

router.post(
  '/:id/activate',
  authorizeRoles(ROLES.SUPER_ADMIN),
  idParam,
  validate,
  projectController.activate
);

router.post(
  '/:id/deactivate',
  authorizeRoles(ROLES.SUPER_ADMIN),
  idParam,
  validate,
  projectController.deactivate
);

router.delete(
  '/:id',
  authorizeRoles(ROLES.SUPER_ADMIN),
  idParam,
  validate,
  projectController.remove
);

router.post(
  '/:id/users',
  authorizePermissions('project_users.add', 'users.manage'),
  projectController.addUser
);

router.delete(
  '/:id/users/:userId',
  authorizePermissions('project_users.add', 'users.manage'),
  projectController.removeUser
);

// Teams inside a project (Frontend, Backend, QA, etc.)
router.get('/:id/teams', idParam, validate, teamController.list);
router.post(
  '/:id/teams',
  authorizePermissions('project_users.add', 'tasks.create', 'users.manage'),
  idParam,
  validate,
  teamController.create
);
router.put(
  '/:id/teams/:teamId',
  authorizePermissions('project_users.add', 'tasks.create', 'users.manage'),
  teamController.update
);
router.delete(
  '/:id/teams/:teamId',
  authorizePermissions('project_users.add', 'tasks.create', 'users.manage'),
  teamController.remove
);
router.post(
  '/:id/teams/:teamId/members',
  authorizePermissions('project_users.add', 'tasks.create', 'users.manage'),
  teamController.addMember
);
router.delete(
  '/:id/teams/:teamId/members/:userId',
  authorizePermissions('project_users.add', 'tasks.create', 'users.manage'),
  teamController.removeMember
);

module.exports = router;
