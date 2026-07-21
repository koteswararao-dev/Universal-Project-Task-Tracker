/**
 * Idempotent database seed — roles, permissions, workflow, settings, Super Admin.
 * Safe to call multiple times (uses findOrCreate).
 */
const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');
const {
  Role,
  Permission,
  RolePermission,
  User,
  WorkflowStatus,
  Setting,
} = require('../models');
const { DEFAULT_WORKFLOW } = require('../constants');
const config = require('../config');
const logger = require('../utils/logger');

const PERMISSIONS = [
  ['Create Project', 'projects.create', 'projects'],
  ['View All Projects', 'projects.view_all', 'projects'],
  ['Update Project', 'projects.update', 'projects'],
  ['Delete Project', 'projects.delete', 'projects'],
  ['Activate Project', 'projects.activate', 'projects'],
  ['Upload CSV', 'csv.upload', 'csv'],
  ['Manage Users', 'users.manage', 'users'],
  ['Assign Project Admin', 'users.assign_admin', 'users'],
  ['Reset Passwords', 'users.reset_password', 'users'],
  ['Manage Roles', 'roles.manage', 'roles'],
  ['Configure Settings', 'settings.manage', 'settings'],
  ['View Analytics', 'analytics.view', 'analytics'],
  ['View Project Dashboard', 'dashboard.view', 'dashboard'],
  ['Add Project Users', 'project_users.add', 'users'],
  ['Create Task', 'tasks.create', 'tasks'],
  ['Edit Task', 'tasks.edit', 'tasks'],
  ['Delete Task', 'tasks.delete', 'tasks'],
  ['Assign Task', 'tasks.assign', 'tasks'],
  ['Bulk Task Ops', 'tasks.bulk', 'tasks'],
  ['Upload Attachments', 'attachments.upload', 'attachments'],
  ['Export Reports', 'reports.export', 'reports'],
  ['View Own Tasks', 'tasks.view_own', 'tasks'],
  ['Update Own Task Status', 'tasks.update_status', 'tasks'],
  ['Add Comments', 'comments.create', 'comments'],
  ['View Audit Logs', 'audit.view', 'audit'],
];

const PROJECT_ADMIN_PERMS = [
  'dashboard.view', 'analytics.view', 'projects.update', 'project_users.add',
  'tasks.create', 'tasks.edit', 'tasks.delete', 'tasks.assign', 'tasks.bulk',
  'attachments.upload', 'reports.export', 'csv.upload',
  'comments.create', 'tasks.view_own', 'tasks.update_status',
];

const USER_PERMS = [
  'tasks.view_own', 'tasks.update_status', 'comments.create',
  'attachments.upload', 'dashboard.view',
];

/**
 * Run full seed (idempotent — uses findOrCreate throughout).
 */
const runSeed = async () => {
  const [superAdminRole] = await Role.findOrCreate({
    where: { slug: 'super_admin' },
    defaults: { name: 'Super Admin', description: 'Full system access', is_system: true },
  });
  const [projectAdminRole] = await Role.findOrCreate({
    where: { slug: 'project_admin' },
    defaults: { name: 'Project Admin', description: 'Manage project', is_system: true },
  });
  const [userRole] = await Role.findOrCreate({
    where: { slug: 'user' },
    defaults: { name: 'User', description: 'Standard member', is_system: true },
  });

  const permIds = {};
  for (const [name, slug, module] of PERMISSIONS) {
    const [p] = await Permission.findOrCreate({
      where: { slug },
      defaults: { name, module, description: name },
    });
    permIds[slug] = p.id;
  }

  const link = async (roleId, slugs) => {
    for (const slug of slugs) {
      await RolePermission.findOrCreate({
        where: { role_id: roleId, permission_id: permIds[slug] },
      });
    }
  };

  await link(superAdminRole.id, Object.keys(permIds));
  await link(projectAdminRole.id, PROJECT_ADMIN_PERMS);
  await link(userRole.id, USER_PERMS);

  for (const s of DEFAULT_WORKFLOW) {
    await WorkflowStatus.findOrCreate({
      where: { project_id: null, slug: s.slug },
      defaults: s,
    });
  }

  const settings = [
    ['app.name', 'Universal Project Task Tracker', true],
    ['app.theme', { defaultMode: 'light', primaryColor: '#1565c0' }, true],
    ['session.access_token_ttl', 900, false],
    ['csv.max_rows', 50000, false],
    ['notifications.email_enabled', false, false],
  ];
  for (const [key, value, isPublic] of settings) {
    await Setting.findOrCreate({
      where: { key },
      defaults: { value, is_public: isPublic, description: key },
    });
  }

  const hash = await bcrypt.hash(config.seed.adminPassword, config.security.bcryptRounds);
  const [admin, created] = await User.findOrCreate({
    where: { email: config.seed.adminEmail },
    defaults: {
      uuid: uuidv4(),
      email: config.seed.adminEmail,
      password_hash: hash,
      first_name: 'Super',
      last_name: 'Admin',
      role_id: superAdminRole.id,
      is_active: true,
      email_verified_at: new Date(),
    },
  });

  if (!created) {
    await admin.update({ password_hash: hash, role_id: superAdminRole.id, is_active: true });
  }

  const demoPassword = await bcrypt.hash('Welcome@123', config.security.bcryptRounds);
  const demoUsers = [
    {
      email: 'rajesh@upttracker.com',
      first_name: 'Rajesh',
      last_name: 'Kumar',
      role_id: projectAdminRole.id,
    },
    {
      email: 'priya@upttracker.com',
      first_name: 'Priya',
      last_name: 'Sharma',
      role_id: projectAdminRole.id,
    },
    {
      email: 'amit@upttracker.com',
      first_name: 'Amit',
      last_name: 'Verma',
      role_id: userRole.id,
    },
  ];

  for (const u of demoUsers) {
    const [user, wasCreated] = await User.findOrCreate({
      where: { email: u.email },
      defaults: {
        uuid: uuidv4(),
        email: u.email,
        password_hash: demoPassword,
        first_name: u.first_name,
        last_name: u.last_name,
        role_id: u.role_id,
        is_active: true,
        email_verified_at: new Date(),
      },
    });
    if (!wasCreated) {
      await user.update({
        password_hash: demoPassword,
        role_id: u.role_id,
        is_active: true,
        first_name: u.first_name,
        last_name: u.last_name,
      });
    }
  }

  logger.info(`Super Admin ready: ${config.seed.adminEmail}`);
  logger.info('Demo users ready: rajesh@ / priya@ / amit@upttracker.com (Welcome@123)');
  return { email: config.seed.adminEmail, created };
};

/**
 * Seed only when the users table has no rows (first boot).
 */
const runSeedIfEmpty = async () => {
  const count = await User.count();
  if (count > 0) {
    logger.info('Users table not empty — skipping seed');
    return false;
  }

  logger.info('Empty database detected — running seed...');
  await runSeed();
  logger.info('Seed completed successfully');
  return true;
};

module.exports = { runSeed, runSeedIfEmpty };
