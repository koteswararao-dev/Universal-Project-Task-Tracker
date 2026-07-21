const { Setting, AuditLog, User } = require('../models');
const { AppError } = require('../utils/errors');
const { getPagination } = require('../utils/pagination');

const getPublicSettings = async () => {
  const rows = await Setting.findAll({ where: { is_public: true } });
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
};

const getAllSettings = async () => {
  const rows = await Setting.findAll({ order: [['key', 'ASC']] });
  return rows;
};

const upsertSetting = async (key, value, description, actorId) => {
  const [row] = await Setting.findOrCreate({
    where: { key },
    defaults: { value, description, updated_by: actorId },
  });
  if (!row.isNewRecord) {
    await row.update({ value, description: description ?? row.description, updated_by: actorId });
  }
  return row;
};

const listAuditLogs = async (query = {}) => {
  const { page, limit, offset } = getPagination(query);
  const where = {};
  if (query.action) where.action = query.action;
  if (query.user_id) where.user_id = query.user_id;
  if (query.entity_type) where.entity_type = query.entity_type;

  const { rows, count } = await AuditLog.findAndCountAll({
    where,
    include: [
      { model: User, as: 'user', attributes: ['id', 'first_name', 'last_name', 'email'] },
    ],
    order: [['created_at', 'DESC']],
    limit,
    offset,
  });
  return { rows, count, page, limit };
};

module.exports = {
  getPublicSettings,
  getAllSettings,
  upsertSetting,
  listAuditLogs,
};
