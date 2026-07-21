const userService = require('../services/userService');
const { success, created, paginated } = require('../utils/apiResponse');
const { asyncHandler } = require('../utils/errors');

exports.list = asyncHandler(async (req, res) => {
  const result = await userService.listUsers(req.query);
  paginated(res, result, result.page, result.limit);
});

exports.create = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.body, req.user);
  created(res, user, 'User created');
});

exports.update = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(req.params.id, req.body, req.user);
  success(res, user, 'User updated');
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const result = await userService.resetUserPassword(
    req.params.id,
    req.body.password,
    req.user
  );
  success(res, result);
});

exports.roles = asyncHandler(async (_req, res) => {
  success(res, await userService.listRoles());
});

exports.permissions = asyncHandler(async (_req, res) => {
  success(res, await userService.listPermissions());
});
