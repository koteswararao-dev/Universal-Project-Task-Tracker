/**
 * Shared RBAC helpers for projects and tasks.
 *
 * Super Admin  — all projects / all tasks
 * Project Admin — membership projects; all tasks in those projects
 * User         — membership projects; only tasks assigned to them
 */
const { ProjectUser, Task } = require('../models');
const { AppError } = require('../utils/errors');
const { ROLES } = require('../constants');

const isSuperAdmin = (actor) => actor?.role === ROLES.SUPER_ADMIN;
const isProjectAdminRole = (actor) => actor?.role === ROLES.PROJECT_ADMIN;
const isUserRole = (actor) => actor?.role === ROLES.USER;

const getMembership = async (actorId, projectId) => {
  if (!projectId) return null;
  return ProjectUser.findOne({
    where: { project_id: projectId, user_id: actorId, is_active: true },
  });
};

const getAccessibleProjectIds = async (actor) => {
  if (isSuperAdmin(actor)) return null; // null = unrestricted
  const memberships = await ProjectUser.findAll({
    where: { user_id: actor.id, is_active: true },
    attributes: ['project_id'],
  });
  const ids = memberships.map((m) => m.project_id);
  return ids.length ? ids : [-1];
};

/**
 * @param {'read'|'manage'} level
 *   read   — any active member (or SA)
 *   manage — SA, or project_admin membership / global project_admin role on that project
 */
const assertCanAccessProject = async (actor, projectId, level = 'read') => {
  if (!projectId) throw new AppError('Project ID required', 400);
  if (isSuperAdmin(actor)) return { allowed: true, membership: null };

  const membership = await getMembership(actor.id, projectId);
  if (!membership) throw new AppError('You do not have access to this project', 403);

  if (level === 'manage') {
    const canManage =
      membership.project_role === 'project_admin' || isProjectAdminRole(actor);
    if (!canManage) {
      throw new AppError('Project admin access required for this action', 403);
    }
  }

  return { allowed: true, membership };
};

/**
 * Load task and enforce role-based access.
 * @param {'read'|'write'|'manage'} level
 *   read    — SA / PA (project member) / assignee
 *   write   — SA / PA manage / assignee (status & progress)
 *   manage  — SA / PA manage only (create-level mutations on others' tasks, delete, assign)
 */
const assertCanAccessTask = async (actor, taskOrId, level = 'read') => {
  const task =
    typeof taskOrId === 'object' && taskOrId?.id
      ? taskOrId
      : await Task.findByPk(taskOrId);

  if (!task) throw new AppError('Task not found', 404);
  if (isSuperAdmin(actor)) return task;

  const membership = await getMembership(actor.id, task.project_id);
  if (!membership) throw new AppError('You do not have access to this task', 403);

  const isAssignee = Number(task.assigned_to) === Number(actor.id);
  const isProjectManager =
    membership.project_role === 'project_admin' || isProjectAdminRole(actor);

  if (isUserRole(actor)) {
    if (!isAssignee) {
      throw new AppError('You can only access tasks assigned to you', 403);
    }
    if (level === 'manage') {
      throw new AppError('Insufficient permissions for this action', 403);
    }
    return task;
  }

  // Project admin (global role or project_role)
  if (level === 'manage' || level === 'write' || level === 'read') {
    if (isProjectManager || membership) return task;
  }

  throw new AppError('You do not have access to this task', 403);
};

/** Fields a regular user may update on their own task */
const USER_EDITABLE_FIELDS = new Set([
  'status_id',
  'actual_hours',
  'description',
]);

/** Fields that require assign permission */
const ASSIGN_FIELDS = new Set(['assigned_to', 'team_id']);

/**
 * Filter update payload by role / permissions.
 */
const filterTaskUpdateFields = (data, actor) => {
  if (isSuperAdmin(actor)) return { ...data };

  if (isUserRole(actor)) {
    const filtered = {};
    for (const key of USER_EDITABLE_FIELDS) {
      if (data[key] !== undefined) filtered[key] = data[key];
    }
    return filtered;
  }

  // Project admin — full edit except strip assign if no assign perm (SA bypass already handled)
  const filtered = { ...data };
  const canAssign =
    actor.permissions?.includes('tasks.assign') ||
    actor.permissions?.includes('tasks.edit');
  if (!canAssign) {
    for (const key of ASSIGN_FIELDS) delete filtered[key];
  }
  return filtered;
};

module.exports = {
  isSuperAdmin,
  isProjectAdminRole,
  isUserRole,
  getMembership,
  getAccessibleProjectIds,
  assertCanAccessProject,
  assertCanAccessTask,
  filterTaskUpdateFields,
  USER_EDITABLE_FIELDS,
};
