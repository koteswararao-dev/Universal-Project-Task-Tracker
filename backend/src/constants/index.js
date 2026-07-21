/**
 * Role-based permission slugs used across middleware and services.
 */
module.exports = {
  ROLES: {
    SUPER_ADMIN: 'super_admin',
    PROJECT_ADMIN: 'project_admin',
    USER: 'user',
  },

  PROJECT_ROLES: {
    PROJECT_ADMIN: 'project_admin',
    MEMBER: 'member',
    VIEWER: 'viewer',
  },

  TASK_PRIORITIES: ['critical', 'high', 'medium', 'low'],

  PROJECT_STATUSES: ['draft', 'active', 'on_hold', 'completed', 'archived', 'inactive'],

  DEFAULT_WORKFLOW: [
    { name: 'New', slug: 'new', color: '#2196f3', sort_order: 1, is_terminal: false },
    { name: 'Assigned', slug: 'assigned', color: '#03a9f4', sort_order: 2, is_terminal: false },
    { name: 'In Progress', slug: 'in_progress', color: '#ff9800', sort_order: 3, is_terminal: false },
    { name: 'Testing', slug: 'testing', color: '#673ab7', sort_order: 4, is_terminal: false },
    { name: 'Review', slug: 'review', color: '#9c27b0', sort_order: 5, is_terminal: false },
    { name: 'Completed', slug: 'completed', color: '#4caf50', sort_order: 6, is_terminal: true },
    { name: 'On Hold', slug: 'on_hold', color: '#ffc107', sort_order: 7, is_terminal: false },
    { name: 'Cancelled', slug: 'cancelled', color: '#9e9e9e', sort_order: 8, is_terminal: true },
  ],

  /** CSV fields that can be mapped during import */
  CSV_MAPPABLE_FIELDS: [
    { key: 'title', label: 'Task Name', required: true },
    { key: 'description', label: 'Description', required: false },
    { key: 'priority', label: 'Priority', required: false },
    { key: 'status', label: 'Status', required: false },
    { key: 'module', label: 'Module', required: false },
    { key: 'feature', label: 'Feature', required: false },
    { key: 'assignee', label: 'Assignee', required: false },
    { key: 'due_date', label: 'Due Date', required: false },
    { key: 'start_date', label: 'Start Date', required: false },
    { key: 'estimated_hours', label: 'Estimated Hours', required: false },
    { key: 'sprint', label: 'Sprint', required: false },
    { key: 'tags', label: 'Tags', required: false },
    { key: 'risk', label: 'Risk', required: false },
  ],

  AUDIT_ACTIONS: {
    LOGIN: 'user.login',
    LOGOUT: 'user.logout',
    PASSWORD_CHANGE: 'user.password_change',
    PASSWORD_RESET: 'user.password_reset',
    PROJECT_CREATE: 'project.create',
    PROJECT_UPDATE: 'project.update',
    PROJECT_DELETE: 'project.delete',
    CSV_UPLOAD: 'csv.upload',
    CSV_IMPORT: 'csv.import',
    TASK_CREATE: 'task.create',
    TASK_UPDATE: 'task.update',
    TASK_DELETE: 'task.delete',
    TASK_ASSIGN: 'task.assign',
    TASK_STATUS: 'task.status_change',
    USER_CREATE: 'user.create',
    USER_UPDATE: 'user.update',
  },

  NOTIFICATION_TYPES: {
    TASK_ASSIGNED: 'task_assigned',
    TASK_REASSIGNED: 'task_reassigned',
    TASK_COMPLETED: 'task_completed',
    TASK_UPDATED: 'task_updated',
    DUE_TODAY: 'due_today',
    OVERDUE: 'overdue',
    COMMENT_ADDED: 'comment_added',
    MENTION: 'mention',
  },
};
