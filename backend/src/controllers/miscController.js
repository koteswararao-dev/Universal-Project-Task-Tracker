const dashboardService = require('../services/dashboardService');
const reportService = require('../services/reportService');
const notificationService = require('../services/notificationService');
const settingsService = require('../services/settingsService');
const { success, paginated } = require('../utils/apiResponse');
const { asyncHandler } = require('../utils/errors');
const { attachmentUpload } = require('../middleware/upload');
const { Attachment } = require('../models');
const { newUuid } = require('../utils/crypto');

exports.dashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboardStats(req.user, {
    projectId: req.query.project_id,
  });
  success(res, data);
});

exports.projectReport = asyncHandler(async (req, res) => {
  success(res, await reportService.projectReport(req.params.projectId, req.user));
});

exports.userReport = asyncHandler(async (req, res) => {
  success(res, await reportService.userReport(req.params.userId, req.user));
});

exports.taskReport = asyncHandler(async (req, res) => {
  success(res, await reportService.taskReport(req.query, req.user));
});

exports.exportCsv = asyncHandler(async (req, res) => {
  const tasks = await reportService.fetchTasksForReport(req.query, req.user);
  const csv = reportService.toCsv(tasks);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=tasks-report.csv');
  res.send(csv);
});

exports.exportExcel = asyncHandler(async (req, res) => {
  const tasks = await reportService.fetchTasksForReport(req.query, req.user);
  const buffer = await reportService.toExcelBuffer(tasks);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename=tasks-report.xlsx');
  res.send(Buffer.from(buffer));
});

exports.exportPdf = asyncHandler(async (req, res) => {
  const tasks = await reportService.fetchTasksForReport(req.query, req.user);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename=tasks-report.pdf');
  reportService.toPdfStream(tasks).pipe(res);
});

exports.listNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.listForUser(req.user.id, {
    page: req.query.page,
    limit: req.query.limit,
    unreadOnly: req.query.unread === 'true',
  });
  paginated(res, result, req.query.page || 1, req.query.limit || 20);
});

exports.markNotificationRead = asyncHandler(async (req, res) => {
  success(res, await notificationService.markRead(req.user.id, req.params.id));
});

exports.markAllNotificationsRead = asyncHandler(async (req, res) => {
  await notificationService.markAllRead(req.user.id);
  success(res, null, 'All notifications marked as read');
});

exports.unreadCount = asyncHandler(async (req, res) => {
  success(res, { count: await notificationService.unreadCount(req.user.id) });
});

exports.getSettings = asyncHandler(async (req, res) => {
  if (req.user.role === 'super_admin') {
    return success(res, await settingsService.getAllSettings());
  }
  success(res, await settingsService.getPublicSettings());
});

exports.updateSetting = asyncHandler(async (req, res) => {
  const row = await settingsService.upsertSetting(
    req.body.key,
    req.body.value,
    req.body.description,
    req.user.id
  );
  success(res, row, 'Setting updated');
});

exports.publicSettings = asyncHandler(async (_req, res) => {
  success(res, await settingsService.getPublicSettings());
});

exports.auditLogs = asyncHandler(async (req, res) => {
  const result = await settingsService.listAuditLogs(req.query);
  paginated(res, result, result.page, result.limit);
});

exports.uploadAttachment = [
  attachmentUpload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'File required' });
    }
    const taskId = req.body.task_id ? Number(req.body.task_id) : null;
    const projectId = req.body.project_id ? Number(req.body.project_id) : null;

    if (taskId) {
      const { assertCanAccessTask } = require('../services/accessService');
      const { TaskHistory } = require('../models');
      await assertCanAccessTask(req.user, taskId, 'write');
      const att = await Attachment.create({
        uuid: newUuid(),
        task_id: taskId,
        project_id: projectId,
        uploaded_by: req.user.id,
        original_name: req.file.originalname,
        stored_name: req.file.filename,
        mime_type: req.file.mimetype,
        file_size: req.file.size,
        storage_path: req.file.path,
      });
      await TaskHistory.create({
        task_id: taskId,
        user_id: req.user.id,
        action: 'attachment',
        field_name: 'file',
        old_value: null,
        new_value: req.file.originalname,
      });
      return success(res, att, 'File uploaded', 201);
    }

    if (projectId) {
      const { assertCanAccessProject } = require('../services/accessService');
      await assertCanAccessProject(req.user, projectId, 'read');
    }

    const att = await Attachment.create({
      uuid: newUuid(),
      task_id: null,
      project_id: projectId,
      uploaded_by: req.user.id,
      original_name: req.file.originalname,
      stored_name: req.file.filename,
      mime_type: req.file.mimetype,
      file_size: req.file.size,
      storage_path: req.file.path,
    });
    success(res, att, 'File uploaded', 201);
  }),
];
