const { Op } = require('sequelize');
const { User, Role, Permission, ProjectUser } = require('../models');
const { hashPassword } = require('../utils/crypto');
const { AppError } = require('../utils/errors');
const { AUDIT_ACTIONS, ROLES } = require('../constants');
const { writeAudit } = require('../middleware/audit');
const { getPagination, getSort } = require('../utils/pagination');

const listUsers = async (query = {}) => {
  const { page, limit, offset } = getPagination(query);
  const order = getSort(query, ['created_at', 'email', 'first_name'], 'created_at');
  const where = {};
  if (query.search) {
    where[Op.or] = [
      { email: { [Op.like]: `%${query.search}%` } },
      { first_name: { [Op.like]: `%${query.search}%` } },
      { last_name: { [Op.like]: `%${query.search}%` } },
    ];
  }
  if (query.role_id) where.role_id = query.role_id;
  if (query.is_active !== undefined) where.is_active = query.is_active === 'true';

  return User.findAndCountAll({
    where,
    include: [{ model: Role, as: 'role', attributes: ['id', 'name', 'slug'] }],
    order,
    limit,
    offset,
  }).then(({ rows, count }) => ({ rows, count, page, limit }));
};

const createUser = async (data, actor) => {
  const exists = await User.findOne({ where: { email: data.email.toLowerCase() } });
  if (exists) throw new AppError('Email already registered', 409);

  const role = await Role.findByPk(data.role_id);
  if (!role) throw new AppError('Invalid role', 400);

  // Only super admin can create another super admin
  if (role.slug === ROLES.SUPER_ADMIN && actor.role !== ROLES.SUPER_ADMIN) {
    throw new AppError('Cannot create Super Admin', 403);
  }

  const user = await User.create({
    email: data.email.toLowerCase().trim(),
    password_hash: await hashPassword(data.password),
    first_name: data.first_name,
    last_name: data.last_name,
    phone: data.phone,
    role_id: data.role_id,
    is_active: data.is_active !== false,
    email_verified_at: new Date(),
  });

  if (data.project_id) {
    await ProjectUser.create({
      project_id: data.project_id,
      user_id: user.id,
      project_role: data.project_role || 'member',
    });
  }

  await writeAudit({
    userId: actor.id,
    action: AUDIT_ACTIONS.USER_CREATE,
    entityType: 'user',
    entityId: user.id,
    newValues: { email: user.email, role_id: user.role_id },
  });

  return User.findByPk(user.id, {
    include: [{ model: Role, as: 'role' }],
  });
};

const updateUser = async (id, data, actor) => {
  const user = await User.findByPk(id);
  if (!user) throw new AppError('User not found', 404);

  const updates = {};
  ['first_name', 'last_name', 'phone', 'avatar_url', 'is_active', 'preferences'].forEach(
    (f) => {
      if (data[f] !== undefined) updates[f] = data[f];
    }
  );
  if (data.role_id !== undefined) updates.role_id = data.role_id;

  await user.update(updates);
  await writeAudit({
    userId: actor.id,
    action: AUDIT_ACTIONS.USER_UPDATE,
    entityType: 'user',
    entityId: id,
    newValues: updates,
  });

  return User.findByPk(id, { include: [{ model: Role, as: 'role' }] });
};

const resetUserPassword = async (id, newPassword, actor) => {
  const user = await User.findByPk(id);
  if (!user) throw new AppError('User not found', 404);
  await user.update({
    password_hash: await hashPassword(newPassword),
    password_changed_at: new Date(),
  });
  await writeAudit({
    userId: actor.id,
    action: AUDIT_ACTIONS.PASSWORD_RESET,
    entityType: 'user',
    entityId: id,
  });
  return { message: 'Password reset successfully' };
};

const listRoles = async () =>
  Role.findAll({
    include: [{ model: Permission, as: 'permissions', through: { attributes: [] } }],
    order: [['id', 'ASC']],
  });

const listPermissions = async () =>
  Permission.findAll({ order: [['module', 'ASC'], ['name', 'ASC']] });

module.exports = {
  listUsers,
  createUser,
  updateUser,
  resetUserPassword,
  listRoles,
  listPermissions,
};
