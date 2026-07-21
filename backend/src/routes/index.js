const express = require('express');
const miscController = require('../controllers/miscController');
const { authenticate, authorizePermissions, authorizeRoles } = require('../middleware/auth');
const { ROLES } = require('../constants');

const router = express.Router();

router.get('/settings/public', miscController.publicSettings);

router.use(authenticate);

router.get('/dashboard', authorizePermissions('dashboard.view', 'analytics.view'), miscController.dashboard);

router.get('/reports/projects/:projectId', authorizePermissions('analytics.view', 'reports.export'), miscController.projectReport);
router.get('/reports/users/:userId', authorizePermissions('analytics.view'), miscController.userReport);
router.get('/reports/tasks', authorizePermissions('analytics.view'), miscController.taskReport);
router.get('/reports/export/csv', authorizePermissions('reports.export'), miscController.exportCsv);
router.get('/reports/export/excel', authorizePermissions('reports.export'), miscController.exportExcel);
router.get('/reports/export/pdf', authorizePermissions('reports.export'), miscController.exportPdf);

router.get('/notifications', miscController.listNotifications);
router.get('/notifications/unread-count', miscController.unreadCount);
router.patch('/notifications/:id/read', miscController.markNotificationRead);
router.post('/notifications/read-all', miscController.markAllNotificationsRead);

router.get('/settings', miscController.getSettings);
router.put('/settings', authorizeRoles(ROLES.SUPER_ADMIN), miscController.updateSetting);

router.get('/audit-logs', authorizePermissions('audit.view'), miscController.auditLogs);

router.post('/attachments', authorizePermissions('attachments.upload'), miscController.uploadAttachment);

module.exports = router;
