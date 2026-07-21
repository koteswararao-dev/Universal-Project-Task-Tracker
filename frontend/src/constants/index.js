export const APP_NAME = import.meta.env.VITE_APP_NAME || 'Universal Project Task Tracker';
export const API_URL = import.meta.env.VITE_API_URL || '/api';

export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  PROJECT_ADMIN: 'project_admin',
  USER: 'user',
};

export const PRIORITIES = [
  { value: 'critical', label: 'Critical', color: '#b71c1c' },
  { value: 'high', label: 'High', color: '#e65100' },
  { value: 'medium', label: 'Medium', color: '#f9a825' },
  { value: 'low', label: 'Low', color: '#2e7d32' },
];

export const WORKFLOW_STATUSES = [
  { slug: 'new', label: 'New' },
  { slug: 'assigned', label: 'Assigned' },
  { slug: 'in_progress', label: 'In Progress' },
  { slug: 'testing', label: 'Testing' },
  { slug: 'review', label: 'Review' },
  { slug: 'completed', label: 'Completed' },
  { slug: 'on_hold', label: 'On Hold' },
  { slug: 'cancelled', label: 'Cancelled' },
];

export const DRAWER_WIDTH = 260;
