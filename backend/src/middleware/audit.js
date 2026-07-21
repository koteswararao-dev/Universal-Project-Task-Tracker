const { AuditLog } = require('../models');
const logger = require('../utils/logger');

/**
 * Persist an audit trail entry. Non-blocking for the request path.
 */
const writeAudit = async ({
  userId = null,
  action,
  entityType = null,
  entityId = null,
  ip = null,
  userAgent = null,
  oldValues = null,
  newValues = null,
  meta = null,
}) => {
  try {
    await AuditLog.create({
      user_id: userId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      ip_address: ip,
      user_agent: userAgent,
      old_values: oldValues,
      new_values: newValues,
      meta,
    });
  } catch (err) {
    logger.error('Failed to write audit log', { err: err.message, action });
  }
};

/** Express middleware factory — logs after successful response */
const auditMiddleware = (action, getEntity = () => ({})) => async (req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode < 400 && body?.success !== false) {
      const entity = getEntity(req, body) || {};
      writeAudit({
        userId: req.user?.id,
        action,
        entityType: entity.type,
        entityId: entity.id,
        ip: req.ip,
        userAgent: req.get('user-agent'),
        newValues: entity.newValues,
        meta: entity.meta,
      });
    }
    return originalJson(body);
  };
  next();
};

module.exports = { writeAudit, auditMiddleware };
