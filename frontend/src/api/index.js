import api from './client';

export const authApi = {
  login: (payload) => api.post('/auth/login', payload),
  logout: () => api.post('/auth/logout', { refreshToken: localStorage.getItem('refreshToken') }),
  me: () => api.get('/auth/me'),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (payload) => api.post('/auth/reset-password', payload),
  changePassword: (payload) => api.post('/auth/change-password', payload),
};

export const projectApi = {
  list: (params) => api.get('/projects', { params }),
  get: (id) => api.get(`/projects/${id}`),
  create: (data) => api.post('/projects', data),
  update: (id, data) => api.put(`/projects/${id}`, data),
  activate: (id) => api.post(`/projects/${id}/activate`),
  deactivate: (id) => api.post(`/projects/${id}/deactivate`),
  remove: (id) => api.delete(`/projects/${id}`),
  addUser: (id, data) => api.post(`/projects/${id}/users`, data),
  removeUser: (id, userId) => api.delete(`/projects/${id}/users/${userId}`),
  listTeams: (id) => api.get(`/projects/${id}/teams`),
  createTeam: (id, data) => api.post(`/projects/${id}/teams`, data),
  updateTeam: (id, teamId, data) => api.put(`/projects/${id}/teams/${teamId}`, data),
  removeTeam: (id, teamId) => api.delete(`/projects/${id}/teams/${teamId}`),
  addTeamMember: (id, teamId, data) => api.post(`/projects/${id}/teams/${teamId}/members`, data),
  removeTeamMember: (id, teamId, userId) =>
    api.delete(`/projects/${id}/teams/${teamId}/members/${userId}`),
};

export const taskApi = {
  list: (params) => api.get('/tasks', { params }),
  get: (id) => api.get(`/tasks/${id}`),
  create: (data) => api.post('/tasks', data),
  update: (id, data) => api.put(`/tasks/${id}`, data),
  remove: (id) => api.delete(`/tasks/${id}`),
  bulkUpdate: (data) => api.post('/tasks/bulk/update', data),
  bulkDelete: (ids) => api.post('/tasks/bulk/delete', { ids }),
  clone: (id) => api.post(`/tasks/${id}/clone`),
  archive: (id, archive = true) => api.post(`/tasks/${id}/archive`, { archive }),
  favorite: (id) => api.post(`/tasks/${id}/favorite`),
  comment: (id, data) => api.post(`/tasks/${id}/comments`, data),
  addChecklist: (id, data) => api.post(`/tasks/${id}/checklists`, data),
};

export const attachmentApi = {
  upload: (formData) =>
    api.post('/attachments', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

export const csvApi = {
  mappableFields: () => api.get('/csv/mappable-fields'),
  upload: (formData) =>
    api.post('/csv/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  uploadForProject: (projectId, formData) =>
    api.post(`/csv/projects/${projectId}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  map: (id, column_mapping) => api.post(`/csv/${id}/map`, { column_mapping }),
  validate: (id) => api.post(`/csv/${id}/validate`),
  import: (id, skipInvalid = true) => api.post(`/csv/${id}/import`, { skipInvalid }),
  get: (id) => api.get(`/csv/${id}`),
  list: (projectId) => api.get(`/csv/projects/${projectId}`),
};

export const dashboardApi = {
  get: (params) => api.get('/dashboard', { params }),
};

export const userApi = {
  list: (params) => api.get('/users', { params }),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  resetPassword: (id, password) => api.post(`/users/${id}/reset-password`, { password }),
  roles: () => api.get('/users/roles/list'),
};

export const reportApi = {
  project: (projectId) => api.get(`/reports/projects/${projectId}`),
  user: (userId) => api.get(`/reports/users/${userId}`),
  tasks: (params) => api.get('/reports/tasks', { params }),
  exportCsv: (params) =>
    api.get('/reports/export/csv', { params, responseType: 'blob' }),
  exportExcel: (params) =>
    api.get('/reports/export/excel', { params, responseType: 'blob' }),
  exportPdf: (params) =>
    api.get('/reports/export/pdf', { params, responseType: 'blob' }),
};

export const notificationApi = {
  list: (params) => api.get('/notifications', { params }),
  unreadCount: () => api.get('/notifications/unread-count'),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/read-all'),
};

export const settingsApi = {
  get: () => api.get('/settings'),
  public: () => api.get('/settings/public'),
  update: (data) => api.put('/settings', data),
};

export const auditApi = {
  list: (params) => api.get('/audit-logs', { params }),
};
