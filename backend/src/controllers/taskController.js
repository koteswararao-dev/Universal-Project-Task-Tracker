const taskService = require('../services/taskService');
const { success, created, paginated } = require('../utils/apiResponse');
const { asyncHandler } = require('../utils/errors');

exports.create = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.body, req.user);
  created(res, task, 'Task created');
});

exports.list = asyncHandler(async (req, res) => {
  const result = await taskService.listTasks(req.user, req.query);
  paginated(res, result, result.page, result.limit);
});

exports.get = asyncHandler(async (req, res) => {
  const task = await taskService.getTask(req.params.id, req.user);
  success(res, task);
});

exports.update = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.params.id, req.body, req.user);
  success(res, task, 'Task updated');
});

exports.remove = asyncHandler(async (req, res) => {
  const result = await taskService.deleteTask(req.params.id, req.user);
  success(res, result);
});

exports.bulkUpdate = asyncHandler(async (req, res) => {
  const result = await taskService.bulkUpdate(req.body, req.user);
  success(res, result, 'Tasks updated');
});

exports.bulkDelete = asyncHandler(async (req, res) => {
  const result = await taskService.bulkDelete(req.body.ids, req.user);
  success(res, result, 'Tasks deleted');
});

exports.clone = asyncHandler(async (req, res) => {
  const task = await taskService.cloneTask(req.params.id, req.user);
  created(res, task, 'Task cloned');
});

exports.archive = asyncHandler(async (req, res) => {
  const task = await taskService.archiveTask(
    req.params.id,
    req.body.archive !== false,
    req.user
  );
  success(res, task);
});

exports.favorite = asyncHandler(async (req, res) => {
  const result = await taskService.toggleFavorite(req.params.id, req.user);
  success(res, result);
});

exports.comment = asyncHandler(async (req, res) => {
  const comment = await taskService.addComment(req.params.id, req.body, req.user);
  created(res, comment, 'Comment added');
});

exports.addChecklist = asyncHandler(async (req, res) => {
  const item = await taskService.addChecklistItem(req.params.id, req.body, req.user);
  created(res, item);
});

exports.toggleChecklist = asyncHandler(async (req, res) => {
  const item = await taskService.toggleChecklist(req.params.itemId, req.user);
  success(res, item);
});

exports.addDependency = asyncHandler(async (req, res) => {
  const dep = await taskService.addDependency(req.params.id, req.body, req.user);
  created(res, dep);
});

exports.watch = asyncHandler(async (req, res) => {
  const w = await taskService.addWatcher(req.params.id, req.user);
  success(res, w);
});
