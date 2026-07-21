const teamService = require('../services/teamService');
const { success, created } = require('../utils/apiResponse');
const { asyncHandler } = require('../utils/errors');

exports.list = asyncHandler(async (req, res) => {
  success(res, await teamService.listTeams(req.params.id, req.user));
});

exports.create = asyncHandler(async (req, res) => {
  const team = await teamService.createTeam(req.params.id, req.body, req.user);
  created(res, team, 'Team created');
});

exports.update = asyncHandler(async (req, res) => {
  success(res, await teamService.updateTeam(req.params.teamId, req.body, req.user), 'Team updated');
});

exports.remove = asyncHandler(async (req, res) => {
  success(res, await teamService.deleteTeam(req.params.teamId, req.user));
});

exports.addMember = asyncHandler(async (req, res) => {
  success(
    res,
    await teamService.addTeamMember(req.params.teamId, req.body, req.user),
    'Member added to team'
  );
});

exports.removeMember = asyncHandler(async (req, res) => {
  success(
    res,
    await teamService.removeTeamMember(req.params.teamId, req.params.userId, req.user),
    'Member removed from team'
  );
});
