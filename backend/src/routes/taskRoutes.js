const express = require('express');
const taskController = require('../controllers/taskController');
const { authenticate, authorizePermissions } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createTaskRules, idParam } = require('../validators');

const router = express.Router();

router.use(authenticate);

router.get('/', taskController.list);
router.get('/:id', idParam, validate, taskController.get);

router.post(
  '/',
  authorizePermissions('tasks.create'),
  createTaskRules,
  validate,
  taskController.create
);

router.put(
  '/:id',
  authorizePermissions('tasks.edit', 'tasks.update_status'),
  idParam,
  validate,
  taskController.update
);

router.delete(
  '/:id',
  authorizePermissions('tasks.delete'),
  idParam,
  validate,
  taskController.remove
);

router.post('/bulk/update', authorizePermissions('tasks.bulk'), taskController.bulkUpdate);
router.post('/bulk/delete', authorizePermissions('tasks.bulk'), taskController.bulkDelete);

router.post('/:id/clone', authorizePermissions('tasks.create'), taskController.clone);
router.post('/:id/archive', authorizePermissions('tasks.edit'), taskController.archive);
router.post('/:id/favorite', taskController.favorite);
router.post('/:id/comments', authorizePermissions('comments.create'), taskController.comment);
router.post('/:id/checklists', taskController.addChecklist);
router.patch('/checklists/:itemId', taskController.toggleChecklist);
router.post('/:id/dependencies', authorizePermissions('tasks.edit'), taskController.addDependency);
router.post('/:id/watch', taskController.watch);

module.exports = router;
