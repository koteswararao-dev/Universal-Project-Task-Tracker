const { body, param, query } = require('express-validator');

const loginRules = [
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password required'),
  body('rememberMe').optional().isBoolean(),
];

const forgotPasswordRules = [
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
];

const resetPasswordRules = [
  body('token').notEmpty().withMessage('Token required'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/[A-Z]/)
    .withMessage('Password must contain an uppercase letter')
    .matches(/[0-9]/)
    .withMessage('Password must contain a number'),
];

const optionalDate = (field) =>
  body(field)
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage(`${field} must be a valid date`)
    .toDate();

const createProjectRules = [
  body('name').trim().notEmpty().withMessage('Project name required').isLength({ max: 255 }),
  body('description').optional({ values: 'falsy' }).isString(),
  body('client_name').optional({ values: 'falsy' }).isString().isLength({ max: 255 }),
  optionalDate('start_date'),
  optionalDate('end_date'),
  body('status').optional({ values: 'falsy' }).isIn(['draft', 'active', 'on_hold', 'completed', 'archived', 'inactive']),
  body('color_theme')
    .optional({ values: 'falsy' })
    .matches(/^#[0-9A-Fa-f]{6}$/)
    .withMessage('Color must be a hex value like #1976d2'),
  body('project_admin_id').optional({ values: 'falsy' }).isInt({ min: 1 }),
  body('member_ids').optional().isArray(),
  body('member_ids.*').optional().isInt({ min: 1 }),
];

const createTaskRules = [
  body('project_id').isInt({ min: 1 }).withMessage('Project ID required'),
  body('title').trim().notEmpty().withMessage('Task title required').isLength({ max: 500 }),
  body('priority').optional({ values: 'falsy' }).isIn(['critical', 'high', 'medium', 'low']),
  body('assigned_to').optional({ values: 'falsy', nullable: true }).isInt({ min: 1 }),
  body('status_id').optional({ values: 'falsy' }).isInt({ min: 1 }),
  body('due_date').optional({ values: 'falsy', nullable: true }).isISO8601(),
  body('start_date').optional({ values: 'falsy', nullable: true }).isISO8601(),
  body('estimated_hours').optional({ values: 'falsy', nullable: true }).isFloat({ min: 0 }),
];

const createUserRules = [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }),
  body('first_name').trim().notEmpty(),
  body('last_name').trim().notEmpty(),
  body('role_id').isInt({ min: 1 }),
];

const idParam = [param('id').isInt({ min: 1 }).withMessage('Invalid ID')];

const paginationQuery = [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
];

module.exports = {
  loginRules,
  forgotPasswordRules,
  resetPasswordRules,
  createProjectRules,
  createTaskRules,
  createUserRules,
  idParam,
  paginationQuery,
};
