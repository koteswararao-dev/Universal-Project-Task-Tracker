const authService = require('../services/authService');
const { success } = require('../utils/apiResponse');
const { asyncHandler } = require('../utils/errors');

exports.login = asyncHandler(async (req, res) => {
  const data = await authService.login({
    email: req.body.email,
    password: req.body.password,
    rememberMe: !!req.body.rememberMe,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  // Refresh token as httpOnly cookie for XSS protection
  res.cookie('refreshToken', data.refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: req.body.rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000,
  });

  success(res, {
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    expiresIn: data.expiresIn,
    user: data.user,
  }, 'Login successful');
});

exports.refresh = asyncHandler(async (req, res) => {
  const token = req.body.refreshToken || req.cookies.refreshToken;
  const data = await authService.refresh({
    refreshToken: token,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  res.cookie('refreshToken', data.refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  success(res, data, 'Token refreshed');
});

exports.logout = asyncHandler(async (req, res) => {
  const token = req.body.refreshToken || req.cookies.refreshToken;
  await authService.logout({
    refreshToken: token,
    userId: req.user?.id,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  res.clearCookie('refreshToken');
  success(res, null, 'Logged out');
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const data = await authService.forgotPassword(req.body.email);
  success(res, data);
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const data = await authService.resetPassword(req.body);
  success(res, data);
});

exports.changePassword = asyncHandler(async (req, res) => {
  const data = await authService.changePassword({
    userId: req.user.id,
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
  });
  success(res, data);
});

exports.me = asyncHandler(async (req, res) => {
  const data = await authService.getMe(req.user.id);
  success(res, data);
});
