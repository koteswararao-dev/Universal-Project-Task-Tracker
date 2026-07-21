/**
 * Application configuration loaded from environment variables.
 * Never hardcode secrets — use .env / Docker secrets in production.
 */
require('dotenv').config();

const toInt = (v, fallback) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : fallback;
};

const toBool = (v, fallback = false) => {
  if (v === undefined || v === null || v === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
};

const config = {
  env: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: toInt(process.env.PORT, 5000),
  appName: process.env.APP_NAME || 'Universal Project Task Tracker',
  appUrl: process.env.APP_URL || 'http://localhost:5000',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: toInt(process.env.DB_PORT, 3306),
    name: process.env.DB_NAME || 'upt_tracker',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    dialect: process.env.DB_DIALECT || 'mysql',
    logging: toBool(process.env.DB_LOGGING, false),
  },

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    rememberMeExpiresIn: process.env.JWT_REMEMBER_ME_EXPIRES_IN || '30d',
  },

  security: {
    bcryptRounds: toInt(process.env.BCRYPT_ROUNDS, 12),
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    rateLimitWindowMs: toInt(process.env.RATE_LIMIT_WINDOW_MS, 900000),
    rateLimitMax: toInt(process.env.RATE_LIMIT_MAX, 200),
    loginRateLimitMax: toInt(process.env.LOGIN_RATE_LIMIT_MAX, 10),
    csrfEnabled: toBool(process.env.CSRF_ENABLED, false),
  },

  upload: {
    maxSizeMb: toInt(process.env.UPLOAD_MAX_SIZE_MB, 25),
    csvMaxRows: toInt(process.env.CSV_MAX_ROWS, 50000),
    dir: process.env.UPLOAD_DIR || 'uploads',
  },

  email: {
    enabled: toBool(process.env.EMAIL_ENABLED, false),
    host: process.env.SMTP_HOST,
    port: toInt(process.env.SMTP_PORT, 587),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM || 'noreply@upttracker.com',
  },

  seed: {
    adminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@upttracker.com',
    adminPassword: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',
  },
};

if (!config.jwt.accessSecret || !config.jwt.refreshSecret) {
  throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are required');
}

module.exports = config;
