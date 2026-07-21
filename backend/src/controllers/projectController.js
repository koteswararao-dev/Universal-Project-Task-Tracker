const projectService = require('../services/projectService');
const { success, created, paginated } = require('../utils/apiResponse');
const { asyncHandler } = require('../utils/errors');

exports.create = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.body, req.user);
  created(res, project, 'Project created');
});

exports.list = asyncHandler(async (req, res) => {
  const result = await projectService.listProjects(req.user, req.query);
  paginated(res, result, result.page, result.limit);
});

exports.get = asyncHandler(async (req, res) => {
  const project = await projectService.getProject(req.params.id, req.user);
  success(res, project);
});

exports.update = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.params.id, req.body, req.user);
  success(res, project, 'Project updated');
});

exports.activate = asyncHandler(async (req, res) => {
  const project = await projectService.setProjectActive(req.params.id, true, req.user);
  success(res, project, 'Project activated');
});

exports.deactivate = asyncHandler(async (req, res) => {
  const project = await projectService.setProjectActive(req.params.id, false, req.user);
  success(res, project, 'Project deactivated');
});

exports.remove = asyncHandler(async (req, res) => {
  const result = await projectService.deleteProject(req.params.id, req.user);
  success(res, result);
});

exports.addUser = asyncHandler(async (req, res) => {
  const membership = await projectService.addProjectUser(req.params.id, req.body, req.user);
  created(res, membership, 'User added to project');
});

exports.removeUser = asyncHandler(async (req, res) => {
  const result = await projectService.removeProjectUser(req.params.id, req.params.userId);
  success(res, result);
});
