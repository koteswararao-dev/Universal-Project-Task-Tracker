const nodemailer = require('nodemailer');
const { Notification } = require('../models');
const config = require('../config');
const logger = require('../utils/logger');
const { newUuid } = require('../utils/crypto');

let transporter = null;
if (config.email.enabled && config.email.host) {
  transporter = nodemailer.createTransport({
    host: config.email.host,
    port: config.email.port,
    secure: config.email.port === 465,
    auth: config.email.user
      ? { user: config.email.user, pass: config.email.pass }
      : undefined,
  });
}

const create = async ({
  userId,
  type,
  title,
  message,
  entityType = null,
  entityId = null,
  meta = null,
  sendEmail = false,
  emailTo = null,
}) => {
  const notification = await Notification.create({
    uuid: newUuid(),
    user_id: userId,
    type,
    title,
    message,
    entity_type: entityType,
    entity_id: entityId,
    meta,
  });

  if (sendEmail && emailTo) {
    const sent = await sendEmailOptional(emailTo, title, message);
    if (sent) await notification.update({ email_sent: true });
  }

  return notification;
};

const sendEmailOptional = async (to, subject, text) => {
  if (!transporter || !config.email.enabled) {
    logger.debug('Email skipped (disabled)', { to, subject });
    return false;
  }
  try {
    await transporter.sendMail({
      from: config.email.from,
      to,
      subject,
      text,
    });
    return true;
  } catch (err) {
    logger.error('Email send failed', { err: err.message, to });
    return false;
  }
};

const listForUser = async (userId, { page = 1, limit = 20, unreadOnly = false }) => {
  const where = { user_id: userId };
  if (unreadOnly) where.is_read = false;
  const offset = (page - 1) * limit;
  return Notification.findAndCountAll({
    where,
    order: [['created_at', 'DESC']],
    limit,
    offset,
  });
};

const markRead = async (userId, notificationId) => {
  const n = await Notification.findOne({ where: { id: notificationId, user_id: userId } });
  if (!n) return null;
  await n.update({ is_read: true, read_at: new Date() });
  return n;
};

const markAllRead = async (userId) =>
  Notification.update(
    { is_read: true, read_at: new Date() },
    { where: { user_id: userId, is_read: false } }
  );

const unreadCount = async (userId) =>
  Notification.count({ where: { user_id: userId, is_read: false } });

module.exports = {
  create,
  sendEmailOptional,
  listForUser,
  markRead,
  markAllRead,
  unreadCount,
};
