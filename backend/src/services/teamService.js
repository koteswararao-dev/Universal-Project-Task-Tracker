const {
  Project,
  ProjectUser,
  ProjectTeam,
  ProjectTeamMember,
  User,
} = require('../models');
const { AppError } = require('../utils/errors');

const assertCanManageProject = async (projectId, actor) => {
  if (actor.role === 'super_admin') return;
  const membership = await ProjectUser.findOne({
    where: {
      project_id: projectId,
      user_id: actor.id,
      is_active: true,
      project_role: 'project_admin',
    },
  });
  if (!membership) {
    throw new AppError('Only Project Admin can manage teams for this project', 403);
  }
};

const listTeams = async (projectId, actor) => {
  const project = await Project.findByPk(projectId);
  if (!project) throw new AppError('Project not found', 404);

  if (actor.role !== 'super_admin') {
    const member = await ProjectUser.findOne({
      where: { project_id: projectId, user_id: actor.id, is_active: true },
    });
    if (!member) throw new AppError('Access denied', 403);
  }

  return ProjectTeam.findAll({
    where: { project_id: projectId, is_active: true },
    include: [
      {
        model: ProjectTeamMember,
        as: 'members',
        include: [
          { model: User, as: 'user', attributes: ['id', 'first_name', 'last_name', 'email'] },
        ],
      },
    ],
    order: [['name', 'ASC']],
  });
};

const createTeam = async (projectId, data, actor) => {
  await assertCanManageProject(projectId, actor);
  const project = await Project.findByPk(projectId);
  if (!project) throw new AppError('Project not found', 404);

  const name = String(data.name || '').trim();
  if (!name) throw new AppError('Team name is required', 400);

  const existing = await ProjectTeam.findOne({
    where: { project_id: projectId, name },
  });
  if (existing) throw new AppError('A team with this name already exists', 409);

  const team = await ProjectTeam.create({
    project_id: projectId,
    name,
    description: data.description || null,
    color: data.color || '#4F46E5',
    created_by: actor.id,
    is_active: true,
  });

  // Optional initial members
  const memberIds = Array.isArray(data.member_ids)
    ? [...new Set(data.member_ids.map(Number).filter(Boolean))]
    : [];

  for (const userId of memberIds) {
    await ensureProjectMember(projectId, userId);
    await ProjectTeamMember.findOrCreate({
      where: { team_id: team.id, user_id: userId },
      defaults: { team_id: team.id, user_id: userId, role_in_team: 'member' },
    });
  }

  return getTeam(team.id);
};

const getTeam = async (teamId) => {
  const team = await ProjectTeam.findByPk(teamId, {
    include: [
      {
        model: ProjectTeamMember,
        as: 'members',
        include: [
          { model: User, as: 'user', attributes: ['id', 'first_name', 'last_name', 'email'] },
        ],
      },
    ],
  });
  if (!team) throw new AppError('Team not found', 404);
  return team;
};

const updateTeam = async (teamId, data, actor) => {
  const team = await ProjectTeam.findByPk(teamId);
  if (!team) throw new AppError('Team not found', 404);
  await assertCanManageProject(team.project_id, actor);

  await team.update({
    name: data.name != null ? String(data.name).trim() : team.name,
    description: data.description !== undefined ? data.description : team.description,
    color: data.color || team.color,
    is_active: data.is_active !== undefined ? data.is_active : team.is_active,
  });
  return getTeam(teamId);
};

const deleteTeam = async (teamId, actor) => {
  const team = await ProjectTeam.findByPk(teamId);
  if (!team) throw new AppError('Team not found', 404);
  await assertCanManageProject(team.project_id, actor);
  await ProjectTeamMember.destroy({ where: { team_id: teamId } });
  await team.destroy();
  return { message: 'Team deleted' };
};

const ensureProjectMember = async (projectId, userId) => {
  await ProjectUser.findOrCreate({
    where: { project_id: projectId, user_id: userId },
    defaults: {
      project_id: projectId,
      user_id: userId,
      project_role: 'member',
      is_active: true,
    },
  });
};

const addTeamMember = async (teamId, { user_id, role_in_team = 'member' }, actor) => {
  const team = await ProjectTeam.findByPk(teamId);
  if (!team) throw new AppError('Team not found', 404);
  await assertCanManageProject(team.project_id, actor);

  const user = await User.findByPk(user_id);
  if (!user || !user.is_active) throw new AppError('User not found or inactive', 404);

  await ensureProjectMember(team.project_id, user_id);

  const role = role_in_team === 'lead' ? 'lead' : 'member';
  const [row] = await ProjectTeamMember.findOrCreate({
    where: { team_id: teamId, user_id },
    defaults: { team_id: teamId, user_id, role_in_team: role },
  });
  if (!row.isNewRecord) await row.update({ role_in_team: role });

  return getTeam(teamId);
};

const removeTeamMember = async (teamId, userId, actor) => {
  const team = await ProjectTeam.findByPk(teamId);
  if (!team) throw new AppError('Team not found', 404);
  await assertCanManageProject(team.project_id, actor);

  const row = await ProjectTeamMember.findOne({
    where: { team_id: teamId, user_id: userId },
  });
  if (!row) throw new AppError('User is not in this team', 404);
  await row.destroy();
  return getTeam(teamId);
};

module.exports = {
  listTeams,
  createTeam,
  getTeam,
  updateTeam,
  deleteTeam,
  addTeamMember,
  removeTeamMember,
};
