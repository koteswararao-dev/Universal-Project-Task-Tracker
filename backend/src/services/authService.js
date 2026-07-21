const {
  User,
  Role,
  Permission,
  RefreshToken,
  PasswordReset,
} = require('../models');
const {
  hashPassword,
  comparePassword,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  generateOpaqueToken,
  expiresAtFromDuration,
} = require('../utils/crypto');
const { AppError } = require('../utils/errors');
const { writeAudit } = require('../middleware/audit');
const { AUDIT_ACTIONS } = require('../constants');
const config = require('../config');
const notificationService = require('./notificationService');

const buildAuthPayload = (user) => ({
  sub: user.id,
  email: user.email,
  role: user.role?.slug,
});

const sanitizeUser = (user) => {
  const json = user.toJSON ? user.toJSON() : user;
  delete json.password_hash;
  return json;
};

const login = async ({ email, password, rememberMe = false, ip, userAgent }) => {
  const user = await User.scope('withPassword').findOne({
    where: { email: email.toLowerCase().trim() },
    include: [
      {
        model: Role,
        as: 'role',
        include: [{ model: Permission, as: 'permissions', through: { attributes: [] } }],
      },
    ],
  });

  if (!user || !(await comparePassword(password, user.password_hash))) {
    throw new AppError('Invalid email or password', 401);
  }
  if (!user.is_active) throw new AppError('Account is deactivated', 403);

  const accessToken = signAccessToken(buildAuthPayload(user));
  const refreshToken = signRefreshToken(buildAuthPayload(user), rememberMe);
  const refreshExpires = expiresAtFromDuration(
    rememberMe ? config.jwt.rememberMeExpiresIn : config.jwt.refreshExpiresIn
  );

  await RefreshToken.create({
    user_id: user.id,
    token_hash: hashToken(refreshToken),
    expires_at: refreshExpires,
    user_agent: userAgent,
    ip_address: ip,
  });

  await user.update({ last_login_at: new Date() });

  await writeAudit({
    userId: user.id,
    action: AUDIT_ACTIONS.LOGIN,
    entityType: 'user',
    entityId: user.id,
    ip,
    userAgent,
  });

  return {
    accessToken,
    refreshToken,
    expiresIn: config.jwt.accessExpiresIn,
    user: {
      ...sanitizeUser(user),
      permissions: (user.role?.permissions || []).map((p) => p.slug),
    },
  };
};

const refresh = async ({ refreshToken, ip, userAgent }) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError('Invalid refresh token', 401);
  }

  const stored = await RefreshToken.findOne({
    where: { token_hash: hashToken(refreshToken), user_id: decoded.sub },
  });
  if (!stored || stored.revoked_at || stored.expires_at < new Date()) {
    throw new AppError('Refresh token expired or revoked', 401);
  }

  const user = await User.findByPk(decoded.sub, {
    include: [{ model: Role, as: 'role' }],
  });
  if (!user || !user.is_active) throw new AppError('User not found', 401);

  // Rotate refresh token
  await stored.update({ revoked_at: new Date() });
  const newRefresh = signRefreshToken(buildAuthPayload(user));
  await RefreshToken.create({
    user_id: user.id,
    token_hash: hashToken(newRefresh),
    expires_at: expiresAtFromDuration(config.jwt.refreshExpiresIn),
    user_agent: userAgent,
    ip_address: ip,
  });

  return {
    accessToken: signAccessToken(buildAuthPayload(user)),
    refreshToken: newRefresh,
    expiresIn: config.jwt.accessExpiresIn,
  };
};

const logout = async ({ refreshToken, userId, ip, userAgent }) => {
  if (refreshToken) {
    await RefreshToken.update(
      { revoked_at: new Date() },
      { where: { token_hash: hashToken(refreshToken) } }
    );
  }
  await writeAudit({
    userId,
    action: AUDIT_ACTIONS.LOGOUT,
    entityType: 'user',
    entityId: userId,
    ip,
    userAgent,
  });
};

const forgotPassword = async (email) => {
  const user = await User.findOne({ where: { email: email.toLowerCase().trim() } });
  // Always return success to avoid email enumeration
  if (!user) return { message: 'If the email exists, a reset link has been sent' };

  const token = generateOpaqueToken();
  await PasswordReset.create({
    user_id: user.id,
    token_hash: hashToken(token),
    expires_at: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
  });

  const resetUrl = `${config.frontendUrl}/reset-password?token=${token}`;
  await notificationService.sendEmailOptional(
    user.email,
    'Password Reset Request',
    `Reset your password: ${resetUrl}\n\nThis link expires in 1 hour.`
  );

  return {
    message: 'If the email exists, a reset link has been sent',
    // Expose token only in non-production for easier local testing
    ...(config.isProd ? {} : { resetToken: token, resetUrl }),
  };
};

const resetPassword = async ({ token, password }) => {
  const record = await PasswordReset.findOne({
    where: { token_hash: hashToken(token) },
  });
  if (!record || record.used_at || record.expires_at < new Date()) {
    throw new AppError('Invalid or expired reset token', 400);
  }

  const passwordHash = await hashPassword(password);
  await User.update(
    { password_hash: passwordHash, password_changed_at: new Date() },
    { where: { id: record.user_id } }
  );
  await record.update({ used_at: new Date() });
  await RefreshToken.update(
    { revoked_at: new Date() },
    { where: { user_id: record.user_id, revoked_at: null } }
  );

  await writeAudit({
    userId: record.user_id,
    action: AUDIT_ACTIONS.PASSWORD_RESET,
    entityType: 'user',
    entityId: record.user_id,
  });

  return { message: 'Password has been reset successfully' };
};

const changePassword = async ({ userId, currentPassword, newPassword }) => {
  const user = await User.scope('withPassword').findByPk(userId);
  if (!user) throw new AppError('User not found', 404);
  if (!(await comparePassword(currentPassword, user.password_hash))) {
    throw new AppError('Current password is incorrect', 400);
  }
  await user.update({
    password_hash: await hashPassword(newPassword),
    password_changed_at: new Date(),
  });
  await writeAudit({
    userId,
    action: AUDIT_ACTIONS.PASSWORD_CHANGE,
    entityType: 'user',
    entityId: userId,
  });
  return { message: 'Password changed successfully' };
};

const getMe = async (userId) => {
  const user = await User.findByPk(userId, {
    include: [
      {
        model: Role,
        as: 'role',
        include: [{ model: Permission, as: 'permissions', through: { attributes: [] } }],
      },
    ],
  });
  if (!user) throw new AppError('User not found', 404);
  return {
    ...sanitizeUser(user),
    permissions: (user.role?.permissions || []).map((p) => p.slug),
  };
};

module.exports = {
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  getMe,
  sanitizeUser,
};
