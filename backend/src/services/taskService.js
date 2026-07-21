const { Op } = require('sequelize');
const {
  Task,
  TaskHistory,
  WorkflowStatus,
  User,
  Project,
  Comment,
  Attachment,
  TaskChecklist,
  TaskDependency,
  FavoriteTask,
  TaskWatcher,
  ProjectUser,
  ProjectTeam,
  sequelize,
} = require('../models');
const { AppError } = require('../utils/errors');
const { AUDIT_ACTIONS, NOTIFICATION_TYPES } = require('../constants');
const { writeAudit } = require('../middleware/audit');
const { getPagination, getSort } = require('../utils/pagination');
const notificationService = require('./notificationService');
const {
  isSuperAdmin,
  isUserRole,
  getAccessibleProjectIds,
  assertCanAccessProject,
  assertCanAccessTask,
  filterTaskUpdateFields,
} = require('./accessService');

const nextTaskKey = async (projectId, transaction) => {
  const project = await Project.findByPk(projectId, { transaction });
  const prefix = (project.slug || 'TSK').substring(0, 6).toUpperCase();
  const count = await Task.count({
    where: { project_id: projectId },
    paranoid: false,
    transaction,
  });
  return `${prefix}-${count + 1}`;
};

const logHistory = async (taskId, userId, action, field, oldVal, newVal, t) => {
  await TaskHistory.create(
    {
      task_id: taskId,
      user_id: userId,
      action,
      field_name: field,
      old_value: oldVal != null ? String(oldVal) : null,
      new_value: newVal != null ? String(newVal) : null,
    },
    { transaction: t }
  );
};

const taskInclude = [
  { model: WorkflowStatus, as: 'status' },
  { model: User, as: 'assignee', attributes: ['id', 'first_name', 'last_name', 'email'] },
  { model: User, as: 'creator', attributes: ['id', 'first_name', 'last_name'] },
  { model: Project, as: 'project', attributes: ['id', 'name', 'slug', 'color_theme'] },
  { model: ProjectTeam, as: 'team', attributes: ['id', 'name', 'color'], required: false },
];

const createTask = async (data, actor) => {
  if (!data.project_id) throw new AppError('project_id is required', 400);
  if (isUserRole(actor)) {
    throw new AppError('Users cannot create tasks', 403);
  }
  await assertCanAccessProject(actor, data.project_id, 'manage');

  return sequelize.transaction(async (t) => {
    let statusId = data.status_id;
    if (!statusId) {
      const defaultStatus = await WorkflowStatus.findOne({
        where: { project_id: data.project_id, slug: 'new' },
        transaction: t,
      });
      if (!defaultStatus) throw new AppError('Project workflow not configured', 400);
      statusId = defaultStatus.id;
    }

    const taskKey = await nextTaskKey(data.project_id, t);
    const task = await Task.create(
      {
        task_key: taskKey,
        project_id: data.project_id,
        parent_id: data.parent_id || null,
        module: data.module,
        feature: data.feature,
        title: data.title,
        description: data.description,
        priority: data.priority || 'medium',
        status_id: statusId,
        assigned_to: data.assigned_to || null,
        team_id: data.team_id || null,
        created_by: actor.id,
        reporter_id: data.reporter_id || actor.id,
        start_date: data.start_date,
        due_date: data.due_date,
        estimated_hours: data.estimated_hours,
        tags: data.tags || [],
        sprint: data.sprint,
        risk: data.risk || 'none',
        is_recurring: data.is_recurring || false,
        recurrence_rule: data.recurrence_rule,
      },
      { transaction: t }
    );

    await logHistory(task.id, actor.id, 'created', null, null, task.title, t);

    if (task.assigned_to) {
      const assignedStatus = await WorkflowStatus.findOne({
        where: { project_id: data.project_id, slug: 'assigned' },
        transaction: t,
      });
      if (assignedStatus && Number(task.status_id) !== Number(assignedStatus.id)) {
        await logHistory(
          task.id,
          actor.id,
          'status_change',
          'status_id',
          task.status_id,
          assignedStatus.id,
          t
        );
        await task.update({ status_id: assignedStatus.id }, { transaction: t });
      }

      await ProjectUser.findOrCreate({
        where: { project_id: data.project_id, user_id: task.assigned_to },
        defaults: {
          project_id: data.project_id,
          user_id: task.assigned_to,
          project_role: 'member',
          is_active: true,
        },
        transaction: t,
      });
      await notificationService.create({
        userId: task.assigned_to,
        type: NOTIFICATION_TYPES.TASK_ASSIGNED,
        title: 'Task assigned to you',
        message: `${task.task_key}: ${task.title}`,
        entityType: 'task',
        entityId: task.id,
      });
    }

    await writeAudit({
      userId: actor.id,
      action: AUDIT_ACTIONS.TASK_CREATE,
      entityType: 'task',
      entityId: task.id,
      newValues: { task_key: task.task_key, title: task.title },
    });

    return task;
  });
};

const buildTaskWhere = async (query, actor) => {
  const where = { is_archived: query.archived === 'true' };

  if (query.project_id) {
    const projectId = Number(query.project_id);
    await assertCanAccessProject(actor, projectId, 'read');
    where.project_id = projectId;
  }

  if (query.status_id) where.status_id = query.status_id;
  if (query.priority) where.priority = query.priority;
  if (query.team_id) where.team_id = query.team_id;
  if (query.module) where.module = query.module;
  if (query.sprint) where.sprint = query.sprint;
  if (query.parent_id === 'null') where.parent_id = null;
  else if (query.parent_id) where.parent_id = query.parent_id;

  if (query.due_from || query.due_to) {
    where.due_date = {};
    if (query.due_from) where.due_date[Op.gte] = query.due_from;
    if (query.due_to) where.due_date[Op.lte] = query.due_to;
  }
  if (query.created_from || query.created_to) {
    where.created_at = {};
    if (query.created_from) where.created_at[Op.gte] = query.created_from;
    if (query.created_to) where.created_at[Op.lte] = query.created_to;
  }
  if (query.overdue === 'true') {
    where.due_date = { [Op.lt]: new Date().toISOString().slice(0, 10) };
  }
  if (query.keyword) {
    where[Op.or] = [
      { title: { [Op.like]: `%${query.keyword}%` } },
      { description: { [Op.like]: `%${query.keyword}%` } },
      { task_key: { [Op.like]: `%${query.keyword}%` } },
    ];
  }

  if (isUserRole(actor)) {
    where.assigned_to = actor.id;
  } else if (query.assigned_to) {
    where.assigned_to = query.assigned_to;
  }

  if (!isSuperAdmin(actor) && !where.project_id) {
    where.project_id = await getAccessibleProjectIds(actor);
  }

  return where;
};

const listTasks = async (actor, query = {}) => {
  const { page, limit, offset } = getPagination(query);
  const order = getSort(
    query,
    ['created_at', 'due_date', 'priority', 'title', 'updated_at'],
    'created_at'
  );
  const where = await buildTaskWhere(query, actor);

  const { rows, count } = await Task.findAndCountAll({
    where,
    include: taskInclude,
    order,
    limit,
    offset,
    distinct: true,
  });

  return { rows, count, page, limit };
};

const getTask = async (id, actor) => {
  const task = await Task.findByPk(id, {
    include: [
      { model: WorkflowStatus, as: 'status' },
      { model: User, as: 'assignee', attributes: ['id', 'first_name', 'last_name', 'email'] },
      { model: User, as: 'creator', attributes: ['id', 'first_name', 'last_name', 'email'] },
      { model: User, as: 'reporter', attributes: ['id', 'first_name', 'last_name', 'email'] },
      {
        model: Project,
        as: 'project',
        include: [{ model: WorkflowStatus, as: 'statuses' }],
      },
      { model: ProjectTeam, as: 'team', attributes: ['id', 'name', 'color'], required: false },
      { model: Task, as: 'subtasks' },
      { model: TaskChecklist, as: 'checklists' },
      {
        model: Comment,
        as: 'comments',
        include: [{ model: User, as: 'author', attributes: ['id', 'first_name', 'last_name'] }],
      },
      {
        model: Attachment,
        as: 'attachments',
        include: [{ model: User, as: 'uploader', attributes: ['id', 'first_name', 'last_name'] }],
      },
      {
        model: TaskHistory,
        as: 'history',
        include: [{ model: User, as: 'user', attributes: ['id', 'first_name', 'last_name'] }],
        limit: 50,
        order: [['created_at', 'DESC']],
        separate: true,
      },
      { model: TaskDependency, as: 'dependencies' },
    ],
  });
  if (!task) throw new AppError('Task not found', 404);
  await assertCanAccessTask(actor, task, 'read');
  return task;
};

const updateTask = async (id, data, actor) => {
  const task = await assertCanAccessTask(actor, id, 'write');
  const filtered = filterTaskUpdateFields(data, actor);

  if (
    filtered.assigned_to !== undefined &&
    !isSuperAdmin(actor) &&
    !actor.permissions?.includes('tasks.assign') &&
    !actor.permissions?.includes('tasks.edit')
  ) {
    delete filtered.assigned_to;
    delete filtered.team_id;
  }

  const trackFields = [
    'title', 'description', 'priority', 'status_id', 'assigned_to', 'team_id',
    'module', 'feature', 'start_date', 'due_date', 'estimated_hours',
    'actual_hours', 'sprint', 'risk', 'tags',
  ];

  await sequelize.transaction(async (t) => {
    const oldStatusId = task.status_id;
    const oldAssignee = task.assigned_to;

    for (const field of trackFields) {
      if (filtered[field] !== undefined && String(filtered[field]) !== String(task[field])) {
        const action = field === 'status_id' ? 'status_change' : 'updated';
        let oldVal = task[field];
        let newVal = filtered[field];

        if (field === 'status_id') {
          const [oldSt, newSt] = await Promise.all([
            WorkflowStatus.findByPk(task.status_id, { transaction: t }),
            WorkflowStatus.findByPk(filtered.status_id, { transaction: t }),
          ]);
          oldVal = oldSt?.name || oldVal;
          newVal = newSt?.name || newVal;
        }

        await logHistory(id, actor.id, action, field, oldVal, newVal, t);
      }
    }

    if (data.comment) {
      await logHistory(id, actor.id, 'comment', 'status_note', null, data.comment, t);
    }

    const updates = {};
    for (const field of trackFields) {
      if (filtered[field] !== undefined) updates[field] = filtered[field];
    }

    if (filtered.status_id && Number(filtered.status_id) !== Number(oldStatusId)) {
      const status = await WorkflowStatus.findByPk(filtered.status_id, { transaction: t });
      if (status?.is_terminal && ['completed', 'cancelled', 'closed'].includes(status.slug)) {
        updates.completed_at = status.slug === 'completed' ? new Date() : task.completed_at;
      }
      if (status && !status.is_terminal) {
        updates.completed_at = null;
      }
      await writeAudit({
        userId: actor.id,
        action: AUDIT_ACTIONS.TASK_STATUS,
        entityType: 'task',
        entityId: id,
        oldValues: { status_id: oldStatusId },
        newValues: { status_id: filtered.status_id, status: status?.name },
      });
    }

    await task.update(updates, { transaction: t });

    if (
      filtered.assigned_to !== undefined &&
      Number(filtered.assigned_to) !== Number(oldAssignee)
    ) {
      if (filtered.assigned_to) {
        const assignedStatus = await WorkflowStatus.findOne({
          where: { project_id: task.project_id, slug: 'assigned' },
          transaction: t,
        });
        if (
          assignedStatus &&
          filtered.status_id === undefined
        ) {
          const cur = await WorkflowStatus.findByPk(task.status_id, { transaction: t });
          if (cur && cur.slug === 'new') {
            await logHistory(
              id,
              actor.id,
              'status_change',
              'status_id',
              cur.name,
              assignedStatus.name,
              t
            );
            await task.update({ status_id: assignedStatus.id }, { transaction: t });
          }
        }

        await ProjectUser.findOrCreate({
          where: { project_id: task.project_id, user_id: filtered.assigned_to },
          defaults: {
            project_id: task.project_id,
            user_id: filtered.assigned_to,
            project_role: 'member',
            is_active: true,
          },
          transaction: t,
        });
        await notificationService.create({
          userId: filtered.assigned_to,
          type: oldAssignee
            ? NOTIFICATION_TYPES.TASK_REASSIGNED
            : NOTIFICATION_TYPES.TASK_ASSIGNED,
          title: oldAssignee ? 'Task reassigned to you' : 'Task assigned to you',
          message: `${task.task_key}: ${task.title}`,
          entityType: 'task',
          entityId: task.id,
        });
      }
      await writeAudit({
        userId: actor.id,
        action: AUDIT_ACTIONS.TASK_ASSIGN,
        entityType: 'task',
        entityId: id,
        newValues: { assigned_to: filtered.assigned_to },
      });
    }
  });

  await writeAudit({
    userId: actor.id,
    action: AUDIT_ACTIONS.TASK_UPDATE,
    entityType: 'task',
    entityId: id,
  });

  return getTask(id, actor);
};

const deleteTask = async (id, actor) => {
  const task = await assertCanAccessTask(actor, id, 'manage');
  await task.destroy();
  await writeAudit({
    userId: actor.id,
    action: AUDIT_ACTIONS.TASK_DELETE,
    entityType: 'task',
    entityId: id,
  });
  return { message: 'Task deleted' };
};

const bulkUpdate = async ({ ids, updates }, actor) => {
  if (!ids?.length) throw new AppError('No task IDs provided', 400);
  if (isUserRole(actor)) throw new AppError('Users cannot bulk update tasks', 403);

  let updated = 0;
  await sequelize.transaction(async (t) => {
    for (const id of ids) {
      try {
        const task = await assertCanAccessTask(actor, id, 'manage');
        const filtered = filterTaskUpdateFields(updates, actor);
        await task.update(filtered, { transaction: t });
        await logHistory(id, actor.id, 'bulk_update', null, null, JSON.stringify(filtered), t);
        updated += 1;
      } catch {
        // skip inaccessible
      }
    }
  });
  return { updated };
};

const bulkDelete = async (ids, actor) => {
  if (isUserRole(actor)) throw new AppError('Users cannot bulk delete tasks', 403);
  let deleted = 0;
  for (const id of ids || []) {
    try {
      await deleteTask(id, actor);
      deleted += 1;
    } catch {
      // skip
    }
  }
  return { deleted };
};

const cloneTask = async (id, actor) => {
  const source = await assertCanAccessTask(actor, id, 'manage');
  const data = source.toJSON();
  delete data.id;
  delete data.uuid;
  delete data.task_key;
  delete data.created_at;
  delete data.updated_at;
  delete data.completed_at;
  data.title = `${data.title} (Copy)`;
  data.assigned_to = null;
  return createTask(data, actor);
};

const archiveTask = async (id, archive = true, actor) => {
  const task = await assertCanAccessTask(actor, id, 'manage');
  await task.update({ is_archived: archive });
  return task;
};

const toggleFavorite = async (taskId, actor) => {
  await assertCanAccessTask(actor, taskId, 'read');
  const existing = await FavoriteTask.findOne({
    where: { task_id: taskId, user_id: actor.id },
  });
  if (existing) {
    await existing.destroy();
    return { favorited: false };
  }
  await FavoriteTask.create({ task_id: taskId, user_id: actor.id });
  return { favorited: true };
};

const addComment = async (taskId, { body, parent_id, mentions }, actor) => {
  const task = await assertCanAccessTask(actor, taskId, 'write');

  const comment = await Comment.create({
    task_id: taskId,
    user_id: actor.id,
    body,
    parent_id: parent_id || null,
    mentions: mentions || [],
  });

  await logHistory(taskId, actor.id, 'comment', null, null, body.slice(0, 200));

  if (Array.isArray(mentions)) {
    for (const uid of mentions) {
      await notificationService.create({
        userId: uid,
        type: NOTIFICATION_TYPES.MENTION,
        title: 'You were mentioned',
        message: `${actor.firstName} mentioned you on ${task.task_key}`,
        entityType: 'task',
        entityId: taskId,
      });
    }
  }

  if (task.assigned_to && task.assigned_to !== actor.id) {
    await notificationService.create({
      userId: task.assigned_to,
      type: NOTIFICATION_TYPES.COMMENT_ADDED,
      title: 'New comment on your task',
      message: `${task.task_key}: ${body.slice(0, 120)}`,
      entityType: 'task',
      entityId: taskId,
    });
  }

  return comment;
};

const addChecklistItem = async (taskId, { title }, actor) => {
  await assertCanAccessTask(actor, taskId, 'write');
  return TaskChecklist.create({
    task_id: taskId,
    title,
    created_by: actor.id,
  });
};

const toggleChecklist = async (itemId, actor) => {
  const item = await TaskChecklist.findByPk(itemId);
  if (!item) throw new AppError('Checklist item not found', 404);
  await assertCanAccessTask(actor, item.task_id, 'write');
  await item.update({
    is_completed: !item.is_completed,
    completed_at: !item.is_completed ? new Date() : null,
  });
  return item;
};

const addDependency = async (taskId, { depends_on_task_id, dependency_type }, actor) => {
  await assertCanAccessTask(actor, taskId, 'manage');
  if (taskId === depends_on_task_id) {
    throw new AppError('Task cannot depend on itself', 400);
  }
  return TaskDependency.create({
    task_id: taskId,
    depends_on_task_id,
    dependency_type: dependency_type || 'blocked_by',
  });
};

const addWatcher = async (taskId, actor) => {
  await assertCanAccessTask(actor, taskId, 'read');
  const [w] = await TaskWatcher.findOrCreate({
    where: { task_id: taskId, user_id: actor.id },
  });
  return w;
};

module.exports = {
  createTask,
  listTasks,
  getTask,
  updateTask,
  deleteTask,
  bulkUpdate,
  bulkDelete,
  cloneTask,
  archiveTask,
  toggleFavorite,
  addComment,
  addChecklistItem,
  toggleChecklist,
  addDependency,
  addWatcher,
  buildTaskWhere,
};
