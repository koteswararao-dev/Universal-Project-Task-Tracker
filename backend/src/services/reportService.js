const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const { Op } = require('sequelize');
const { Task, WorkflowStatus, User, Project, ProjectUser } = require('../models');
const { AppError } = require('../utils/errors');
const {
  isUserRole,
  getAccessibleProjectIds,
  assertCanAccessProject,
} = require('./accessService');

const fetchTasksForReport = async (filters = {}, actor = null) => {
  const where = { is_archived: false };
  if (filters.project_id) {
    if (actor) await assertCanAccessProject(actor, filters.project_id, 'read');
    where.project_id = filters.project_id;
  } else if (actor) {
    const ids = await getAccessibleProjectIds(actor);
    if (ids) where.project_id = ids;
  }
  if (actor && isUserRole(actor)) {
    where.assigned_to = actor.id;
  } else if (filters.assigned_to) {
    where.assigned_to = filters.assigned_to;
  }
  if (filters.priority) where.priority = filters.priority;
  if (filters.status_id) where.status_id = filters.status_id;
  if (filters.sprint) where.sprint = filters.sprint;
  if (filters.module) where.module = filters.module;
  if (filters.overdue === 'true') {
    where.due_date = { [Op.lt]: new Date().toISOString().slice(0, 10) };
  }

  return Task.findAll({
    where,
    include: [
      { model: WorkflowStatus, as: 'status' },
      { model: User, as: 'assignee', attributes: ['id', 'first_name', 'last_name', 'email'] },
      { model: Project, as: 'project', attributes: ['id', 'name'] },
    ],
    order: [['created_at', 'DESC']],
  });
};

const projectReport = async (projectId, actor) => {
  await assertCanAccessProject(actor, projectId, 'read');
  const project = await Project.findByPk(projectId);
  if (!project) throw new AppError('Project not found', 404);
  const tasks = await fetchTasksForReport({ project_id: projectId }, actor);
  const members = await ProjectUser.count({ where: { project_id: projectId } });

  const byStatus = {};
  const byPriority = {};
  tasks.forEach((t) => {
    const s = t.status?.name || 'Unknown';
    byStatus[s] = (byStatus[s] || 0) + 1;
    byPriority[t.priority] = (byPriority[t.priority] || 0) + 1;
  });

  return {
    project,
    summary: {
      totalTasks: tasks.length,
      members,
      byStatus,
      byPriority,
      completed: tasks.filter((t) => t.completed_at).length,
    },
    tasks,
  };
};

const userReport = async (userId, actor) => {
  const user = await User.findByPk(userId);
  if (!user) throw new AppError('User not found', 404);
  const tasks = await fetchTasksForReport({ assigned_to: userId }, actor);
  return {
    user: { id: user.id, name: `${user.first_name} ${user.last_name}`, email: user.email },
    summary: {
      total: tasks.length,
      completed: tasks.filter((t) => t.completed_at).length,
      overdue: tasks.filter(
        (t) =>
          t.due_date &&
          t.due_date < new Date().toISOString().slice(0, 10) &&
          !t.completed_at
      ).length,
    },
    tasks,
  };
};

const taskReport = (filters, actor) => fetchTasksForReport(filters, actor);

const toCsv = (tasks) => {
  const headers = [
    'Task Key', 'Title', 'Project', 'Module', 'Priority', 'Status',
    'Assignee', 'Due Date', 'Sprint', 'Created At',
  ];
  const lines = [headers.join(',')];
  tasks.forEach((t) => {
    const row = [
      t.task_key,
      `"${(t.title || '').replace(/"/g, '""')}"`,
      t.project?.name || '',
      t.module || '',
      t.priority,
      t.status?.name || '',
      t.assignee ? `${t.assignee.first_name} ${t.assignee.last_name}` : '',
      t.due_date || '',
      t.sprint || '',
      t.created_at,
    ];
    lines.push(row.join(','));
  });
  return lines.join('\n');
};

const toExcelBuffer = async (tasks, sheetName = 'Tasks') => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheetName);
  ws.columns = [
    { header: 'Task Key', key: 'task_key', width: 14 },
    { header: 'Title', key: 'title', width: 40 },
    { header: 'Project', key: 'project', width: 20 },
    { header: 'Module', key: 'module', width: 16 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Assignee', key: 'assignee', width: 20 },
    { header: 'Due Date', key: 'due_date', width: 14 },
    { header: 'Sprint', key: 'sprint', width: 12 },
  ];
  tasks.forEach((t) => {
    ws.addRow({
      task_key: t.task_key,
      title: t.title,
      project: t.project?.name,
      module: t.module,
      priority: t.priority,
      status: t.status?.name,
      assignee: t.assignee
        ? `${t.assignee.first_name} ${t.assignee.last_name}`
        : '',
      due_date: t.due_date,
      sprint: t.sprint,
    });
  });
  return wb.xlsx.writeBuffer();
};

const toPdfStream = (tasks, title = 'Task Report') => {
  const doc = new PDFDocument({ margin: 40, size: 'A4' });
  doc.fontSize(18).text(title, { underline: true });
  doc.moveDown();
  doc.fontSize(10);
  tasks.slice(0, 200).forEach((t, i) => {
    doc.text(
      `${i + 1}. [${t.task_key}] ${t.title} | ${t.priority} | ${t.status?.name || ''} | Due: ${t.due_date || 'N/A'}`
    );
  });
  if (tasks.length > 200) {
    doc.moveDown().text(`... and ${tasks.length - 200} more tasks`);
  }
  doc.end();
  return doc;
};

module.exports = {
  projectReport,
  userReport,
  taskReport,
  fetchTasksForReport,
  toCsv,
  toExcelBuffer,
  toPdfStream,
};
