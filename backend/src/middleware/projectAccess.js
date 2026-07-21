const { ProjectUser } = require('../models');
const { AppError } = require('../utils/errors');
const { ROLES } = require('../constants');

/**
 * Ensure the authenticated user can access a project.
 * Super Admin always allowed. Others must be active project members.
 */
const requireProjectAccess = async (req, _res, next) => {
  try {
    if (req.user.role === ROLES.SUPER_ADMIN) return next();

    const projectId = Number(
      req.params.projectId || req.params.id || req.body.project_id || req.query.project_id
    );
    if (!projectId) throw new AppError('Project ID required', 400);

    const membership = await ProjectUser.findOne({
      where: { project_id: projectId, user_id: req.user.id, is_active: true },
    });
    if (!membership) throw new AppError('You do not have access to this project', 403);

    req.projectMembership = membership;
    next();
  } catch (err) {
    next(err);
  }
};

const requireProjectAdmin = async (req, _res, next) => {
  try {
    if (req.user.role === ROLES.SUPER_ADMIN) return next();
    if (req.user.role === ROLES.PROJECT_ADMIN) {
      const projectId = Number(req.params.projectId || req.params.id || req.body.project_id);
      const membership = await ProjectUser.findOne({
        where: {
          project_id: projectId,
          user_id: req.user.id,
          project_role: 'project_admin',
          is_active: true,
        },
      });
      if (!membership) throw new AppError('Project admin access required', 403);
      req.projectMembership = membership;
      return next();
    }
    throw new AppError('Project admin access required', 403);
  } catch (err) {
    next(err);
  }
};

module.exports = { requireProjectAccess, requireProjectAdmin };
