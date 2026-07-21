const { verifyAccessToken } = require('../utils/crypto');
const { AppError } = require('../utils/errors');
const { User, Role, Permission } = require('../models');
const { ROLES } = require('../constants');

/**
 * Require a valid JWT access token.
 * Attaches req.user with id, role slug, and permission slugs.
 */
const authenticate = async (req, _res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new AppError('Authentication required', 401);
    }

    const token = header.slice(7);
    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      throw new AppError('Invalid or expired access token', 401);
    }

    const user = await User.findByPk(decoded.sub, {
      include: [
        {
          model: Role,
          as: 'role',
          include: [{ model: Permission, as: 'permissions', through: { attributes: [] } }],
        },
      ],
    });

    if (!user || !user.is_active) {
      throw new AppError('User account is inactive or not found', 401);
    }

    req.user = {
      id: user.id,
      uuid: user.uuid,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      roleId: user.role_id,
      role: user.role?.slug,
      permissions: (user.role?.permissions || []).map((p) => p.slug),
    };
    next();
  } catch (err) {
    next(err);
  }
};

/** Require one of the given global roles */
const authorizeRoles = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError('Insufficient role privileges', 403));
  }
  next();
};

/** Require at least one permission slug */
const authorizePermissions = (...perms) => (req, _res, next) => {
  if (req.user?.role === ROLES.SUPER_ADMIN) return next();
  const has = perms.some((p) => req.user?.permissions?.includes(p));
  if (!has) return next(new AppError('Insufficient permissions', 403));
  next();
};

const optionalAuth = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next();
  try {
    await authenticate(req, _res, next);
  } catch {
    next();
  }
};

module.exports = {
  authenticate,
  authorizeRoles,
  authorizePermissions,
  optionalAuth,
};
