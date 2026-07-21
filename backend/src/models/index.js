/**
 * Sequelize models & associations for Universal Project Task Tracker.
 */
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Role = sequelize.define(
  'Role',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    slug: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    description: { type: DataTypes.STRING(255) },
    is_system: { type: DataTypes.BOOLEAN, defaultValue: false },
  },
  { tableName: 'roles' }
);

const Permission = sequelize.define(
  'Permission',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(100), allowNull: false },
    slug: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    module: { type: DataTypes.STRING(50), allowNull: false },
    description: { type: DataTypes.STRING(255) },
  },
  { tableName: 'permissions' }
);

const RolePermission = sequelize.define(
  'RolePermission',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    role_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    permission_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  },
  { tableName: 'role_permissions', updatedAt: false }
);

const User = sequelize.define(
  'User',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    uuid: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, unique: true },
    email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    password_hash: { type: DataTypes.STRING(255), allowNull: false },
    first_name: { type: DataTypes.STRING(100), allowNull: false },
    last_name: { type: DataTypes.STRING(100), allowNull: false },
    phone: { type: DataTypes.STRING(30) },
    avatar_url: { type: DataTypes.STRING(500) },
    role_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
    email_verified_at: { type: DataTypes.DATE },
    last_login_at: { type: DataTypes.DATE },
    password_changed_at: { type: DataTypes.DATE },
    preferences: { type: DataTypes.JSON },
    deleted_at: { type: DataTypes.DATE },
  },
  {
    tableName: 'users',
    paranoid: true,
    deletedAt: 'deleted_at',
    defaultScope: {
      attributes: { exclude: ['password_hash'] },
    },
    scopes: {
      withPassword: { attributes: { include: ['password_hash'] } },
    },
  }
);

const RefreshToken = sequelize.define(
  'RefreshToken',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    token_hash: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    revoked_at: { type: DataTypes.DATE },
    user_agent: { type: DataTypes.STRING(500) },
    ip_address: { type: DataTypes.STRING(45) },
  },
  { tableName: 'refresh_tokens', updatedAt: false }
);

const PasswordReset = sequelize.define(
  'PasswordReset',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    token_hash: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    used_at: { type: DataTypes.DATE },
  },
  { tableName: 'password_resets', updatedAt: false }
);

const Project = sequelize.define(
  'Project',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    uuid: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, unique: true },
    name: { type: DataTypes.STRING(255), allowNull: false },
    slug: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    description: { type: DataTypes.TEXT },
    client_name: { type: DataTypes.STRING(255) },
    start_date: { type: DataTypes.DATEONLY },
    end_date: { type: DataTypes.DATEONLY },
    status: {
      type: DataTypes.ENUM('draft', 'active', 'on_hold', 'completed', 'archived', 'inactive'),
      defaultValue: 'draft',
    },
    color_theme: { type: DataTypes.STRING(20), defaultValue: '#1976d2' },
    is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
    created_by: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    settings: { type: DataTypes.JSON },
    deleted_at: { type: DataTypes.DATE },
  },
  { tableName: 'projects', paranoid: true, deletedAt: 'deleted_at' }
);

const ProjectUser = sequelize.define(
  'ProjectUser',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    project_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    project_role: {
      type: DataTypes.ENUM('project_admin', 'member', 'viewer'),
      defaultValue: 'member',
    },
    is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
    joined_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { tableName: 'project_users' }
);

const ProjectTeam = sequelize.define(
  'ProjectTeam',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    project_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false },
    description: { type: DataTypes.STRING(500) },
    color: { type: DataTypes.STRING(20), defaultValue: '#4F46E5' },
    created_by: { type: DataTypes.INTEGER.UNSIGNED },
    is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  { tableName: 'project_teams' }
);

const ProjectTeamMember = sequelize.define(
  'ProjectTeamMember',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    team_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    role_in_team: {
      type: DataTypes.ENUM('lead', 'member'),
      defaultValue: 'member',
    },
  },
  { tableName: 'project_team_members', updatedAt: false }
);

const WorkflowStatus = sequelize.define(
  'WorkflowStatus',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    project_id: { type: DataTypes.INTEGER.UNSIGNED },
    name: { type: DataTypes.STRING(50), allowNull: false },
    slug: { type: DataTypes.STRING(50), allowNull: false },
    color: { type: DataTypes.STRING(20), defaultValue: '#9e9e9e' },
    sort_order: { type: DataTypes.INTEGER, defaultValue: 0 },
    is_terminal: { type: DataTypes.BOOLEAN, defaultValue: false },
    is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  { tableName: 'workflow_statuses' }
);

const Task = sequelize.define(
  'Task',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    uuid: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, unique: true },
    task_key: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    project_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    team_id: { type: DataTypes.INTEGER.UNSIGNED },
    parent_id: { type: DataTypes.INTEGER.UNSIGNED },
    module: { type: DataTypes.STRING(150) },
    feature: { type: DataTypes.STRING(150) },
    title: { type: DataTypes.STRING(500), allowNull: false },
    description: { type: DataTypes.TEXT },
    priority: {
      type: DataTypes.ENUM('critical', 'high', 'medium', 'low'),
      defaultValue: 'medium',
    },
    status_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    assigned_to: { type: DataTypes.INTEGER.UNSIGNED },
    created_by: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    reporter_id: { type: DataTypes.INTEGER.UNSIGNED },
    start_date: { type: DataTypes.DATEONLY },
    due_date: { type: DataTypes.DATEONLY },
    estimated_hours: { type: DataTypes.DECIMAL(8, 2) },
    actual_hours: { type: DataTypes.DECIMAL(8, 2) },
    tags: { type: DataTypes.JSON },
    sprint: { type: DataTypes.STRING(100) },
    risk: {
      type: DataTypes.ENUM('none', 'low', 'medium', 'high', 'critical'),
      defaultValue: 'none',
    },
    is_recurring: { type: DataTypes.BOOLEAN, defaultValue: false },
    recurrence_rule: { type: DataTypes.STRING(255) },
    is_archived: { type: DataTypes.BOOLEAN, defaultValue: false },
    completed_at: { type: DataTypes.DATE },
    deleted_at: { type: DataTypes.DATE },
  },
  { tableName: 'tasks', paranoid: true, deletedAt: 'deleted_at' }
);

const TaskDependency = sequelize.define(
  'TaskDependency',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    task_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    depends_on_task_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    dependency_type: {
      type: DataTypes.ENUM('blocks', 'blocked_by', 'relates_to'),
      defaultValue: 'blocked_by',
    },
  },
  { tableName: 'task_dependencies', updatedAt: false }
);

const TaskChecklist = sequelize.define(
  'TaskChecklist',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    task_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    title: { type: DataTypes.STRING(500), allowNull: false },
    is_completed: { type: DataTypes.BOOLEAN, defaultValue: false },
    sort_order: { type: DataTypes.INTEGER, defaultValue: 0 },
    created_by: { type: DataTypes.INTEGER.UNSIGNED },
    completed_at: { type: DataTypes.DATE },
  },
  { tableName: 'task_checklists' }
);

const TaskWatcher = sequelize.define(
  'TaskWatcher',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    task_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  },
  { tableName: 'task_watchers', updatedAt: false }
);

const FavoriteTask = sequelize.define(
  'FavoriteTask',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    task_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  },
  { tableName: 'favorite_tasks', updatedAt: false }
);

const TaskHistory = sequelize.define(
  'TaskHistory',
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    task_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED },
    action: { type: DataTypes.STRING(50), allowNull: false },
    field_name: { type: DataTypes.STRING(100) },
    old_value: { type: DataTypes.TEXT },
    new_value: { type: DataTypes.TEXT },
  },
  { tableName: 'task_history', updatedAt: false }
);

const Comment = sequelize.define(
  'Comment',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    uuid: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, unique: true },
    task_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    parent_id: { type: DataTypes.INTEGER.UNSIGNED },
    body: { type: DataTypes.TEXT, allowNull: false },
    mentions: { type: DataTypes.JSON },
    is_edited: { type: DataTypes.BOOLEAN, defaultValue: false },
    deleted_at: { type: DataTypes.DATE },
  },
  { tableName: 'comments', paranoid: true, deletedAt: 'deleted_at' }
);

const Attachment = sequelize.define(
  'Attachment',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    uuid: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, unique: true },
    task_id: { type: DataTypes.INTEGER.UNSIGNED },
    project_id: { type: DataTypes.INTEGER.UNSIGNED },
    uploaded_by: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    original_name: { type: DataTypes.STRING(255), allowNull: false },
    stored_name: { type: DataTypes.STRING(255), allowNull: false },
    mime_type: { type: DataTypes.STRING(100), allowNull: false },
    file_size: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    storage_path: { type: DataTypes.STRING(500), allowNull: false },
  },
  { tableName: 'attachments', updatedAt: false }
);

const CsvImport = sequelize.define(
  'CsvImport',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    uuid: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, unique: true },
    project_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    uploaded_by: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    file_name: { type: DataTypes.STRING(255), allowNull: false },
    storage_path: { type: DataTypes.STRING(500), allowNull: false },
    column_mapping: {
      type: DataTypes.JSON,
      get() {
        const raw = this.getDataValue('column_mapping');
        if (raw == null) return null;
        if (typeof raw === 'object') return raw;
        try {
          let parsed = JSON.parse(raw);
          if (typeof parsed === 'string') parsed = JSON.parse(parsed);
          return parsed;
        } catch {
          return null;
        }
      },
      set(value) {
        // Always store a real object so MySQL JSON is an object, not a quoted string
        if (value == null) {
          this.setDataValue('column_mapping', null);
          return;
        }
        if (typeof value === 'string') {
          try {
            let parsed = JSON.parse(value);
            if (typeof parsed === 'string') parsed = JSON.parse(parsed);
            this.setDataValue('column_mapping', parsed);
          } catch {
            this.setDataValue('column_mapping', null);
          }
          return;
        }
        this.setDataValue('column_mapping', value);
      },
    },
    status: {
      type: DataTypes.ENUM(
        'uploaded',
        'mapped',
        'validating',
        'validated',
        'importing',
        'completed',
        'failed'
      ),
      defaultValue: 'uploaded',
    },
    total_rows: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    valid_rows: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    invalid_rows: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    imported_rows: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    duplicate_rows: { type: DataTypes.INTEGER.UNSIGNED, defaultValue: 0 },
    error_log: {
      type: DataTypes.JSON,
      get() {
        const raw = this.getDataValue('error_log');
        if (raw == null) return null;
        if (typeof raw === 'object') return raw;
        try {
          let parsed = JSON.parse(raw);
          if (typeof parsed === 'string') parsed = JSON.parse(parsed);
          return parsed;
        } catch {
          return null;
        }
      },
      set(value) {
        if (value == null) {
          this.setDataValue('error_log', null);
          return;
        }
        if (typeof value === 'string') {
          try {
            let parsed = JSON.parse(value);
            if (typeof parsed === 'string') parsed = JSON.parse(parsed);
            this.setDataValue('error_log', parsed);
          } catch {
            this.setDataValue('error_log', null);
          }
          return;
        }
        this.setDataValue('error_log', value);
      },
    },
    preview_data: {
      type: DataTypes.JSON,
      get() {
        const raw = this.getDataValue('preview_data');
        if (raw == null) return null;
        if (typeof raw === 'object') return raw;
        try {
          let parsed = JSON.parse(raw);
          if (typeof parsed === 'string') parsed = JSON.parse(parsed);
          return parsed;
        } catch {
          return null;
        }
      },
      set(value) {
        if (value == null) {
          this.setDataValue('preview_data', null);
          return;
        }
        if (typeof value === 'string') {
          try {
            let parsed = JSON.parse(value);
            if (typeof parsed === 'string') parsed = JSON.parse(parsed);
            this.setDataValue('preview_data', parsed);
          } catch {
            this.setDataValue('preview_data', null);
          }
          return;
        }
        this.setDataValue('preview_data', value);
      },
    },
    completed_at: { type: DataTypes.DATE },
  },
  { tableName: 'csv_imports' }
);

const Notification = sequelize.define(
  'Notification',
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    uuid: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, unique: true },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    type: { type: DataTypes.STRING(50), allowNull: false },
    title: { type: DataTypes.STRING(255), allowNull: false },
    message: { type: DataTypes.TEXT, allowNull: false },
    entity_type: { type: DataTypes.STRING(50) },
    entity_id: { type: DataTypes.INTEGER.UNSIGNED },
    meta: { type: DataTypes.JSON },
    is_read: { type: DataTypes.BOOLEAN, defaultValue: false },
    read_at: { type: DataTypes.DATE },
    email_sent: { type: DataTypes.BOOLEAN, defaultValue: false },
  },
  { tableName: 'notifications', updatedAt: false }
);

const AuditLog = sequelize.define(
  'AuditLog',
  {
    id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER.UNSIGNED },
    action: { type: DataTypes.STRING(100), allowNull: false },
    entity_type: { type: DataTypes.STRING(50) },
    entity_id: { type: DataTypes.INTEGER.UNSIGNED },
    ip_address: { type: DataTypes.STRING(45) },
    user_agent: { type: DataTypes.STRING(500) },
    old_values: { type: DataTypes.JSON },
    new_values: { type: DataTypes.JSON },
    meta: { type: DataTypes.JSON },
  },
  { tableName: 'audit_logs', updatedAt: false }
);

const SavedFilter = sequelize.define(
  'SavedFilter',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    name: { type: DataTypes.STRING(150), allowNull: false },
    entity_type: { type: DataTypes.STRING(50), defaultValue: 'task' },
    filter_json: { type: DataTypes.JSON, allowNull: false },
    is_shared: { type: DataTypes.BOOLEAN, defaultValue: false },
  },
  { tableName: 'saved_filters' }
);

const Setting = sequelize.define(
  'Setting',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    key: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    value: { type: DataTypes.JSON, allowNull: false },
    description: { type: DataTypes.STRING(255) },
    is_public: { type: DataTypes.BOOLEAN, defaultValue: false },
    updated_by: { type: DataTypes.INTEGER.UNSIGNED },
  },
  { tableName: 'settings' }
);

// -------------------- Associations --------------------
Role.hasMany(User, { foreignKey: 'role_id', as: 'users' });
User.belongsTo(Role, { foreignKey: 'role_id', as: 'role' });

Role.belongsToMany(Permission, {
  through: RolePermission,
  foreignKey: 'role_id',
  otherKey: 'permission_id',
  as: 'permissions',
});
Permission.belongsToMany(Role, {
  through: RolePermission,
  foreignKey: 'permission_id',
  otherKey: 'role_id',
  as: 'roles',
});

User.hasMany(RefreshToken, { foreignKey: 'user_id', as: 'refreshTokens' });
RefreshToken.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(PasswordReset, { foreignKey: 'user_id', as: 'passwordResets' });
PasswordReset.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(Project, { foreignKey: 'created_by', as: 'createdProjects' });
Project.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

Project.belongsToMany(User, {
  through: ProjectUser,
  foreignKey: 'project_id',
  otherKey: 'user_id',
  as: 'members',
});
User.belongsToMany(Project, {
  through: ProjectUser,
  foreignKey: 'user_id',
  otherKey: 'project_id',
  as: 'projects',
});
Project.hasMany(ProjectUser, { foreignKey: 'project_id', as: 'projectUsers' });
ProjectUser.belongsTo(Project, { foreignKey: 'project_id', as: 'project' });
ProjectUser.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Project.hasMany(ProjectTeam, { foreignKey: 'project_id', as: 'teams' });
ProjectTeam.belongsTo(Project, { foreignKey: 'project_id', as: 'project' });
ProjectTeam.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
ProjectTeam.hasMany(ProjectTeamMember, { foreignKey: 'team_id', as: 'members' });
ProjectTeamMember.belongsTo(ProjectTeam, { foreignKey: 'team_id', as: 'team' });
ProjectTeamMember.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
ProjectTeam.belongsToMany(User, {
  through: ProjectTeamMember,
  foreignKey: 'team_id',
  otherKey: 'user_id',
  as: 'users',
});

Project.hasMany(WorkflowStatus, { foreignKey: 'project_id', as: 'statuses' });
WorkflowStatus.belongsTo(Project, { foreignKey: 'project_id', as: 'project' });

Project.hasMany(Task, { foreignKey: 'project_id', as: 'tasks' });
Task.belongsTo(Project, { foreignKey: 'project_id', as: 'project' });
Task.belongsTo(ProjectTeam, { foreignKey: 'team_id', as: 'team' });
ProjectTeam.hasMany(Task, { foreignKey: 'team_id', as: 'tasks' });
Task.belongsTo(WorkflowStatus, { foreignKey: 'status_id', as: 'status' });
Task.belongsTo(User, { foreignKey: 'assigned_to', as: 'assignee' });
Task.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
Task.belongsTo(User, { foreignKey: 'reporter_id', as: 'reporter' });
Task.belongsTo(Task, { foreignKey: 'parent_id', as: 'parent' });
Task.hasMany(Task, { foreignKey: 'parent_id', as: 'subtasks' });

Task.hasMany(TaskHistory, { foreignKey: 'task_id', as: 'history' });
TaskHistory.belongsTo(Task, { foreignKey: 'task_id', as: 'task' });
TaskHistory.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Task.hasMany(Comment, { foreignKey: 'task_id', as: 'comments' });
Comment.belongsTo(Task, { foreignKey: 'task_id', as: 'task' });
Comment.belongsTo(User, { foreignKey: 'user_id', as: 'author' });

Task.hasMany(Attachment, { foreignKey: 'task_id', as: 'attachments' });
Attachment.belongsTo(Task, { foreignKey: 'task_id', as: 'task' });
Attachment.belongsTo(User, { foreignKey: 'uploaded_by', as: 'uploader' });

Task.hasMany(TaskChecklist, { foreignKey: 'task_id', as: 'checklists' });
TaskChecklist.belongsTo(Task, { foreignKey: 'task_id', as: 'task' });

Task.belongsToMany(User, {
  through: TaskWatcher,
  foreignKey: 'task_id',
  otherKey: 'user_id',
  as: 'watchers',
});

Task.hasMany(TaskDependency, { foreignKey: 'task_id', as: 'dependencies' });

Project.hasMany(CsvImport, { foreignKey: 'project_id', as: 'csvImports' });
CsvImport.belongsTo(Project, { foreignKey: 'project_id', as: 'project' });
CsvImport.belongsTo(User, { foreignKey: 'uploaded_by', as: 'uploader' });

User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications' });
Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(AuditLog, { foreignKey: 'user_id', as: 'auditLogs' });
AuditLog.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(SavedFilter, { foreignKey: 'user_id', as: 'savedFilters' });
SavedFilter.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = {
  sequelize,
  Role,
  Permission,
  RolePermission,
  User,
  RefreshToken,
  PasswordReset,
  Project,
  ProjectUser,
  ProjectTeam,
  ProjectTeamMember,
  WorkflowStatus,
  Task,
  TaskDependency,
  TaskChecklist,
  TaskWatcher,
  FavoriteTask,
  TaskHistory,
  Comment,
  Attachment,
  CsvImport,
  Notification,
  AuditLog,
  SavedFilter,
  Setting,
};
