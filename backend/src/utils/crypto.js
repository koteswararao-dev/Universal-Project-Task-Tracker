const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');

const hashPassword = async (plain) =>
  bcrypt.hash(plain, config.security.bcryptRounds);

const comparePassword = async (plain, hash) => bcrypt.compare(plain, hash);

const signAccessToken = (payload) =>
  jwt.sign(payload, config.jwt.accessSecret, {
    expiresIn: config.jwt.accessExpiresIn,
  });

const signRefreshToken = (payload, rememberMe = false) =>
  jwt.sign(payload, config.jwt.refreshSecret, {
    expiresIn: rememberMe
      ? config.jwt.rememberMeExpiresIn
      : config.jwt.refreshExpiresIn,
  });

const verifyAccessToken = (token) =>
  jwt.verify(token, config.jwt.accessSecret);

const verifyRefreshToken = (token) =>
  jwt.verify(token, config.jwt.refreshSecret);

/** SHA-256 hash for storing opaque tokens (refresh / reset) */
const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

const generateOpaqueToken = () => crypto.randomBytes(48).toString('hex');

const newUuid = () => uuidv4();

/** Parse JWT expiresIn strings like "15m", "7d" into Date */
const expiresAtFromDuration = (duration) => {
  const match = String(duration).match(/^(\d+)([smhd])$/);
  if (!match) return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const n = parseInt(match[1], 10);
  const unit = match[2];
  const ms =
    unit === 's' ? n * 1000 :
    unit === 'm' ? n * 60 * 1000 :
    unit === 'h' ? n * 60 * 60 * 1000 :
    n * 24 * 60 * 60 * 1000;
  return new Date(Date.now() + ms);
};

module.exports = {
  hashPassword,
  comparePassword,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashToken,
  generateOpaqueToken,
  newUuid,
  expiresAtFromDuration,
};
