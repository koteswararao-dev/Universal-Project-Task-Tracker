/**
 * Example repository layer — keep complex queries here as the app grows.
 * Services call repositories; controllers stay thin.
 */
const { Project, Task } = require('../models');

const findProjectById = (id, options = {}) => Project.findByPk(id, options);

const countTasksByProject = (projectId) =>
  Task.count({ where: { project_id: projectId, is_archived: false } });

module.exports = {
  findProjectById,
  countTasksByProject,
};
