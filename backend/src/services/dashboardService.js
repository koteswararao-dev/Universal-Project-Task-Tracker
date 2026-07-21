const { Op, fn, col, literal } = require('sequelize');
const {
  Task,
  WorkflowStatus,
  Project,
  ProjectUser,
  User,
} = require('../models');
const {
  isSuperAdmin,
  isUserRole,
  getAccessibleProjectIds,
  assertCanAccessProject,
} = require('./accessService');

/**
 * Aggregate dashboard metrics — scoped by role / project.
 * SA: all projects; PA: assigned projects (all tasks); User: own tasks only.
 */
const getDashboardStats = async (actor, { projectId } = {}) => {
  const taskWhere = { is_archived: false };
  const projectWhere = { is_active: true };

  if (projectId) {
    await assertCanAccessProject(actor, projectId, 'read');
    taskWhere.project_id = projectId;
    projectWhere.id = projectId;
  } else if (!isSuperAdmin(actor)) {
    const ids = await getAccessibleProjectIds(actor);
    taskWhere.project_id = ids;
    projectWhere.id = ids;
  }

  if (isUserRole(actor)) {
    taskWhere.assigned_to = actor.id;
  }

  const statusWhere = projectId
    ? { project_id: projectId }
    : isSuperAdmin(actor)
      ? { project_id: { [Op.ne]: null } }
      : { project_id: taskWhere.project_id };

  const statuses = await WorkflowStatus.findAll({ where: statusWhere });
  const statusMap = Object.fromEntries(statuses.map((s) => [s.id, s]));

  const tasks = await Task.findAll({
    where: taskWhere,
    attributes: [
      'id', 'status_id', 'priority', 'due_date', 'assigned_to',
      'completed_at', 'created_at', 'sprint', 'module',
    ],
  });

  const today = new Date().toISOString().slice(0, 10);
  let completed = 0;
  let pending = 0;
  let inProgress = 0;
  let blocked = 0;
  let overdue = 0;
  let highPriority = 0;
  let lowPriority = 0;
  let onHold = 0;
  let testing = 0;
  let review = 0;

  const statusCounts = {};
  const priorityCounts = { critical: 0, high: 0, medium: 0, low: 0 };

  for (const t of tasks) {
    const st = statusMap[t.status_id];
    const slug = st?.slug || 'unknown';
    statusCounts[slug] = (statusCounts[slug] || 0) + 1;
    priorityCounts[t.priority] = (priorityCounts[t.priority] || 0) + 1;

    if (['completed', 'closed'].includes(slug)) completed += 1;
    else if (slug === 'in_progress') inProgress += 1;
    else if (['blocked', 'on_hold'].includes(slug)) {
      blocked += 1;
      if (slug === 'on_hold') onHold += 1;
    } else if (['new', 'assigned', 'reopened'].includes(slug)) pending += 1;
    else if (slug === 'testing') testing += 1;
    else if (['review', 'code_review'].includes(slug)) review += 1;

    if (
      t.due_date &&
      t.due_date < today &&
      !['completed', 'closed', 'cancelled'].includes(slug)
    ) {
      overdue += 1;
    }
    if (['high', 'critical'].includes(t.priority)) highPriority += 1;
    if (t.priority === 'low') lowPriority += 1;
  }

  const teamMembers = projectId
    ? await ProjectUser.count({ where: { project_id: projectId, is_active: true } })
    : isSuperAdmin(actor)
      ? await User.count({ where: { is_active: true } })
      : await ProjectUser.count({
          where: {
            project_id: Array.isArray(taskWhere.project_id)
              ? taskWhere.project_id
              : taskWhere.project_id,
            is_active: true,
          },
        });

  const totalProjects = isSuperAdmin(actor)
    ? await Project.count({ where: projectWhere })
    : await ProjectUser.count({ where: { user_id: actor.id, is_active: true } });

  const monthlyProgress = await Task.findAll({
    where: {
      ...taskWhere,
      created_at: { [Op.gte]: literal('DATE_SUB(CURDATE(), INTERVAL 6 MONTH)') },
    },
    attributes: [
      [fn('DATE_FORMAT', col('created_at'), '%Y-%m'), 'month'],
      [fn('COUNT', col('id')), 'created'],
      [
        fn('SUM', literal('CASE WHEN completed_at IS NOT NULL THEN 1 ELSE 0 END')),
        'completed',
      ],
    ],
    group: [fn('DATE_FORMAT', col('created_at'), '%Y-%m')],
    order: [[fn('DATE_FORMAT', col('created_at'), '%Y-%m'), 'ASC']],
    raw: true,
  });

  const userPerformance = isUserRole(actor)
    ? []
    : await Task.findAll({
        where: { ...taskWhere, assigned_to: { [Op.ne]: null } },
        attributes: [
          'assigned_to',
          [fn('COUNT', col('Task.id')), 'total'],
          [
            fn('SUM', literal('CASE WHEN completed_at IS NOT NULL THEN 1 ELSE 0 END')),
            'completed',
          ],
        ],
        include: [
          {
            model: User,
            as: 'assignee',
            attributes: ['id', 'first_name', 'last_name'],
          },
        ],
        group: ['assigned_to', 'assignee.id'],
        order: [[fn('COUNT', col('Task.id')), 'DESC']],
        limit: 10,
      });

  const completionTrend = await Task.findAll({
    where: {
      ...taskWhere,
      completed_at: { [Op.gte]: literal('DATE_SUB(CURDATE(), INTERVAL 30 DAY)') },
    },
    attributes: [
      [fn('DATE', col('completed_at')), 'day'],
      [fn('COUNT', col('id')), 'count'],
    ],
    group: [fn('DATE', col('completed_at'))],
    order: [[fn('DATE', col('completed_at')), 'ASC']],
    raw: true,
  });

  return {
    role: actor.role,
    cards: {
      totalTasks: tasks.length,
      completed,
      pending,
      inProgress,
      blocked,
      onHold,
      testing,
      review,
      overdue,
      highPriority,
      lowPriority,
      teamMembers,
      totalProjects,
    },
    charts: {
      statusPie: Object.entries(statusCounts).map(([name, value]) => ({ name, value })),
      priorityChart: Object.entries(priorityCounts).map(([name, value]) => ({ name, value })),
      monthlyProgress,
      userPerformance: (userPerformance || []).map((r) => ({
        userId: r.assigned_to,
        name: r.assignee
          ? `${r.assignee.first_name} ${r.assignee.last_name}`
          : 'Unknown',
        total: Number(r.get('total')),
        completed: Number(r.get('completed')),
      })),
      completionTrend,
    },
  };
};

module.exports = { getDashboardStats };
