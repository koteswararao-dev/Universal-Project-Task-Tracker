/**
 * MySQL server connectivity — create database, wait for readiness, helpful errors.
 */
const mysql = require('mysql2/promise');
const config = require('../config');
const logger = require('./logger');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const formatMysqlError = (err) => {
  const { host, port, user, name } = config.db;

  if (err.code === 'ER_ACCESS_DENIED_ERROR') {
    return (
      `MySQL access denied for user "${user}"@${host}:${port}. ` +
      'Check DB_USER and DB_PASSWORD in backend/.env'
    );
  }
  if (err.code === 'ECONNREFUSED') {
    return (
      `Cannot connect to MySQL at ${host}:${port}. ` +
      'Ensure MySQL is running and DB_HOST/DB_PORT are correct.'
    );
  }
  if (err.code === 'ENOTFOUND') {
    return `MySQL host "${host}" not found. Check DB_HOST in backend/.env`;
  }
  if (err.code === 'ER_BAD_DB_ERROR') {
    return `Database "${name}" is not available. Bootstrap will create it on first run.`;
  }

  return err.message;
};

/**
 * Wait until MySQL accepts connections (Docker / slow local startup).
 */
const waitForMysql = async ({
  maxAttempts = parseInt(process.env.DB_CONNECT_RETRIES, 10) || 30,
  delayMs = parseInt(process.env.DB_CONNECT_DELAY_MS, 10) || 2000,
} = {}) => {
  const { host, port, user, password } = config.db;
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const connection = await mysql.createConnection({
        host,
        port,
        user,
        password,
        connectTimeout: 10_000,
      });
      await connection.ping();
      await connection.end();
      if (attempt > 1) {
        logger.info(`MySQL ready after ${attempt} attempt(s)`);
      }
      return;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        logger.warn(
          `Waiting for MySQL (${attempt}/${maxAttempts}): ${formatMysqlError(err)}`
        );
        await sleep(delayMs);
      }
    }
  }

  const message = formatMysqlError(lastError);
  const error = new Error(message);
  error.code = lastError?.code;
  throw error;
};

/**
 * CREATE DATABASE IF NOT EXISTS using credentials from .env.
 */
const ensureDatabase = async () => {
  const { host, port, user, password, name } = config.db;

  const connection = await mysql.createConnection({
    host,
    port,
    user,
    password,
    connectTimeout: 10_000,
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    logger.info(`Database ready: ${name}`);
  } finally {
    await connection.end();
  }
};

/**
 * Connection to the application database (optionally with multi-statement support).
 */
const createDatabaseConnection = async ({ multipleStatements = false } = {}) => {
  const { host, port, user, password, name } = config.db;

  return mysql.createConnection({
    host,
    port,
    user,
    password,
    database: name,
    multipleStatements,
    connectTimeout: 10_000,
  });
};

module.exports = {
  waitForMysql,
  ensureDatabase,
  createDatabaseConnection,
  formatMysqlError,
};
