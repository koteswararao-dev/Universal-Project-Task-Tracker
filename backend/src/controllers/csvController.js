const csvService = require('../services/csvService');
const { success, created } = require('../utils/apiResponse');
const { asyncHandler, AppError } = require('../utils/errors');

exports.upload = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('CSV file is required', 400);
  const result = await csvService.uploadCsv({
    projectId: req.body.project_id || req.params.projectId,
    file: req.file,
    actor: req.user,
  });
  created(res, result, 'CSV uploaded');
});

exports.map = asyncHandler(async (req, res) => {
  const record = await csvService.saveMapping(req.params.id, req.body.column_mapping);
  success(res, record, 'Mapping saved');
});

exports.validate = asyncHandler(async (req, res) => {
  const record = await csvService.validateImport(req.params.id);
  success(res, record, 'Validation complete');
});

exports.import = asyncHandler(async (req, res) => {
  const record = await csvService.executeImport(req.params.id, req.user, {
    skipInvalid: req.body.skipInvalid !== false,
  });
  success(res, record, 'Import completed');
});

exports.get = asyncHandler(async (req, res) => {
  const record = await csvService.getImport(req.params.id);
  success(res, record);
});

exports.list = asyncHandler(async (req, res) => {
  const rows = await csvService.listImports(req.params.projectId);
  success(res, rows);
});

exports.mappableFields = asyncHandler(async (_req, res) => {
  success(res, csvService.CSV_MAPPABLE_FIELDS);
});
