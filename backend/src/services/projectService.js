const slugify = require('slugify');
const { Op } = require('sequelize');
const {
  Project,
  ProjectUser,
  WorkflowStatus,
  User,
  Task,
  sequelize,
} = require('../models');
const { AppError } = require('../utils/errors');
const { DEFAULT_WORKFLOW, AUDIT_ACTIONS } = require('../constants');
const { writeAudit } = require('../middleware/audit');
const { getPagination, getSort } = require('../utils/pagination');

const uniqueSlug = async (name) => {
  let base = slugify(name, { lower: true, strict: true }) || 'project';
  let slug = base;
  let i = 1;
  while (await Project.findOne({ where: { slug }, paranoid: false })) {
    slug = `${base}-${i++}`;
  }
  return slug;
};

/**
 * Create a new independent project with workflow, Project Admin, and members.
 */
const createProject = async (data, actor) => {
  const slug = await uniqueSlug(data.name);
  // Super Admin picks admin; Project Admin creating a project becomes the admin
  const adminId = data.project_admin_id
    ? Number(data.project_admin_id)
    : actor.role === 'project_admin'
      ? actor.id
      : null;
  const memberIds = Array.isArray(data.member_ids)
    ? [...new Set(data.member_ids.map(Number).filter(Boolean))]
    : [];

  if (adminId) {
    const adminUser = await User.findByPk(adminId);
    if (!adminUser || !adminUser.is_active) {
      throw new AppError('Selected Project Admin not found or inactive', 400);
    }
  }

  const result = await sequelize.transaction(async (t) => {
    const project = await Project.create(
      {
        name: data.name,
        slug,
        description: data.description,
        client_name: data.client_name,
        start_date: data.start_date,
        end_date: data.end_date,
        status: data.status || 'active',
        color_theme: data.color_theme || '#1976d2',
        is_active: true,
        created_by: actor.id,
        settings: data.settings || {},
      },
      { transaction: t }
    );

    const globalStatuses = await WorkflowStatus.findAll({
      where: { project_id: null },
      order: [['sort_order', 'ASC']],
      transaction: t,
    });
    const statuses = globalStatuses.length
      ? globalStatuses
      : DEFAULT_WORKFLOW.map((s) => ({ ...s }));

    await WorkflowStatus.bulkCreate(
      statuses.map((s) => ({
        project_id: project.id,
        name: s.name,
        slug: s.slug,
        color: s.color,
        sort_order: s.sort_order,
        is_terminal: s.is_terminal,
        is_active: true,
      })),
      { transaction: t }
    );

    if (adminId) {
      await ProjectUser.create(
        {
          project_id: project.id,
          user_id: adminId,
          project_role: 'project_admin',
          is_active: true,
        },
        { transaction: t }
      );
    }

    for (const userId of memberIds) {
      if (adminId && userId === adminId) continue;
      await ProjectUser.findOrCreate({
        where: { project_id: project.id, user_id: userId },
        defaults: {
          project_id: project.id,
          user_id: userId,
          project_role: 'member',
          is_active: true,
        },
        transaction: t,
      });
    }

    return project;
  });

  await writeAudit({
    userId: actor.id,
    action: AUDIT_ACTIONS.PROJECT_CREATE,
    entityType: 'project',
    entityId: result.id,
    newValues: {
      name: result.name,
      slug: result.slug,
      project_admin_id: adminId,
      member_ids: memberIds,
    },
  });

  return getProject(result.id, actor);
};

const listProjects = async (actor, query = {}) => {
  const { page, limit, offset } = getPagination(query);
  const order = getSort(query, ['name', 'created_at', 'status', 'start_date'], 'created_at');
  const where = {};

  if (query.status) where.status = query.status;
  if (query.is_active !== undefined) where.is_active = query.is_active === 'true';
  if (query.search) {
    where[Op.or] = [
      { name: { [Op.like]: `%${query.search}%` } },
      { client_name: { [Op.like]: `%${query.search}%` } },
    ];
  }

  // Non-super-admins only see projects they belong to
  if (actor.role !== 'super_admin') {
    const memberships = await ProjectUser.findAll({
      where: { user_id: actor.id, is_active: true },
      attributes: ['project_id'],
    });
    where.id = memberships.map((m) => m.project_id);
  }

  const { rows, count } = await Project.findAndCountAll({
    where,
    include: [
      { model: User, as: 'creator', attributes: ['id', 'first_name', 'last_name', 'email'] },
    ],
    order,
    limit,
    offset,
    distinct: true,
  });

  // Attach task counts
  const withCounts = await Promise.all(
    rows.map(async (p) => {
      const taskCount = await Task.count({ where: { project_id: p.id } });
      const memberCount = await ProjectUser.count({ where: { project_id: p.id } });
      return { ...p.toJSON(), taskCount, memberCount };
    })
  );

  return { rows: withCounts, count, page, limit };
};

const getProject = async (id, actor) => {
  const { ProjectTeam, ProjectTeamMember } = require('../models');
  const project = await Project.findByPk(id, {
    include: [
      { model: User, as: 'creator', attributes: ['id', 'first_name', 'last_name', 'email'] },
      { model: WorkflowStatus, as: 'statuses' },
      {
        model: ProjectUser,
        as: 'projectUsers',
        include: [{ model: User, as: 'user', attributes: ['id', 'first_name', 'last_name', 'email'] }],
      },
      {
        model: ProjectTeam,
        as: 'teams',
        where: { is_active: true },
        required: false,
        include: [
          {
            model: ProjectTeamMember,
            as: 'members',
            include: [
              { model: User, as: 'user', attributes: ['id', 'first_name', 'last_name', 'email'] },
            ],
          },
        ],
      },
    ],
  });
  if (!project) throw new AppError('Project not found', 404);

  if (actor.role !== 'super_admin') {
    const member = await ProjectUser.findOne({
      where: { project_id: id, user_id: actor.id, is_active: true },
    });
    if (!member) throw new AppError('Access denied', 403);
  }

  return project;
};

const updateProject = async (id, data, actor) => {
  const project = await Project.findByPk(id);
  if (!project) throw new AppError('Project not found', 404);

  const old = project.toJSON();
  await project.update({
    name: data.name ?? project.name,
    description: data.description ?? project.description,
    client_name: data.client_name ?? project.client_name,
    start_date: data.start_date ?? project.start_date,
    end_date: data.end_date ?? project.end_date,
    status: data.status ?? project.status,
    color_theme: data.color_theme ?? project.color_theme,
    settings: data.settings ?? project.settings,
  });

  await writeAudit({
    userId: actor.id,
    action: AUDIT_ACTIONS.PROJECT_UPDATE,
    entityType: 'project',
    entityId: id,
    oldValues: old,
    newValues: project.toJSON(),
  });

  return project;
};

const setProjectActive = async (id, isActive, actor) => {
  const project = await Project.findByPk(id);
  if (!project) throw new AppError('Project not found', 404);
  await project.update({
    is_active: isActive,
    status: isActive ? 'active' : 'inactive',
  });
  await writeAudit({
    userId: actor.id,
    action: AUDIT_ACTIONS.PROJECT_UPDATE,
    entityType: 'project',
    entityId: id,
    newValues: { is_active: isActive },
  });
  return project;
};

const deleteProject = async (id, actor) => {
  const project = await Project.findByPk(id);
  if (!project) throw new AppError('Project not found', 404);
  await project.destroy();
  await writeAudit({
    userId: actor.id,
    action: AUDIT_ACTIONS.PROJECT_DELETE,
    entityType: 'project',
    entityId: id,
  });
  return { message: 'Project deleted' };
};

const addProjectUser = async (projectId, { user_id, project_role = 'member' }, actor) => {
  const project = await Project.findByPk(projectId);
  if (!project) throw new AppError('Project not found', 404);
  const user = await User.findByPk(user_id);
  if (!user) throw new AppError('User not found', 404);

  // Non-super-admins may only manage members of projects they administer
  if (actor.role !== 'super_admin') {
    const adminMembership = await ProjectUser.findOne({
      where: {
        project_id: projectId,
        user_id: actor.id,
        is_active: true,
        project_role: 'project_admin',
      },
    });
    if (!adminMembership) {
      throw new AppError('Only the Project Admin can add members to this project', 403);
    }
  }

  const role = ['project_admin', 'member', 'viewer'].includes(project_role)
    ? project_role
    : 'member';

  const [membership] = await ProjectUser.findOrCreate({
    where: { project_id: projectId, user_id },
    defaults: { project_role: role, is_active: true },
  });
  if (!membership.isNewRecord) {
    await membership.update({ project_role: role, is_active: true });
  }
  return ProjectUser.findByPk(membership.id, {
    include: [{ model: User, as: 'user', attributes: ['id', 'first_name', 'last_name', 'email'] }],
  });
};

const removeProjectUser = async (projectId, userId) => {
  const membership = await ProjectUser.findOne({
    where: { project_id: projectId, user_id: userId },
  });
  if (!membership) throw new AppError('Membership not found', 404);
  await membership.destroy();
  return { message: 'User removed from project' };
};

module.exports = {
  createProject,
  listProjects,
  getProject,
  updateProject,
  setProjectActive,
  deleteProject,
  addProjectUser,
  removeProjectUser,
};
