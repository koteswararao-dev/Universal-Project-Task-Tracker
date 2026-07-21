const { validationResult } = require('express-validator');
const { AppError } = require('../utils/errors');

/** Run express-validator result check */
const validate = (req, _res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return next(
      new AppError('Validation failed', 422, errors.array().map((e) => ({
        field: e.path,
        message: e.msg,
      })))
    );
  }
  next();
};

module.exports = { validate };
