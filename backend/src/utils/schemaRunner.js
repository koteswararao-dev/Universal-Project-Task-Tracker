/**
 * Resolve path to database/schema.sql (local dev + Docker).
 */
const fs = require('fs');
const path = require('path');

const resolveSchemaPath = () => {
  if (process.env.SCHEMA_SQL_PATH && fs.existsSync(process.env.SCHEMA_SQL_PATH)) {
    return process.env.SCHEMA_SQL_PATH;
  }

  const candidates = [
    path.resolve(__dirname, '../../../database/schema.sql'),
    path.resolve(process.cwd(), 'database/schema.sql'),
    path.resolve(process.cwd(), '../database/schema.sql'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  throw new Error(
    'database/schema.sql not found. Set SCHEMA_SQL_PATH or run from the project root.'
  );
};

/**
 * Convert schema.sql into idempotent DDL only (no DROP, no INSERT, IF NOT EXISTS).
 */
const prepareBootstrapSql = (rawSql) => {
  const seedMarker = '-- Seed Data';
  let ddl = rawSql.includes(seedMarker) ? rawSql.split(seedMarker)[0] : rawSql;

  ddl = ddl
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('--')) return true;
      if (/^CREATE DATABASE/i.test(trimmed)) return false;
      if (/^USE `/i.test(trimmed)) return false;
      if (/^DROP TABLE/i.test(trimmed)) return false;
      if (/^INSERT INTO/i.test(trimmed)) return false;
      return true;
    })
    .join('\n')
    .replace(/CREATE TABLE `/gi, 'CREATE TABLE IF NOT EXISTS `');

  return ddl;
};

/**
 * Check whether core application tables exist.
 */
const schemaTablesExist = async (connection, databaseName) => {
  const [rows] = await connection.query(
    `SELECT COUNT(*) AS cnt
     FROM information_schema.tables
     WHERE table_schema = ? AND table_name = 'users'`,
    [databaseName]
  );
  return Number(rows[0].cnt) > 0;
};

/**
 * Apply schema.sql on first boot only. Does not drop or recreate existing tables.
 */
const runSchemaIfNeeded = async (connection, databaseName, logger) => {
  const exists = await schemaTablesExist(connection, databaseName);
  if (exists) {
    logger.info('Schema tables already exist — skipping schema.sql');
    return false;
  }

  const schemaPath = resolveSchemaPath();
  logger.info(`Applying schema from ${schemaPath}`);

  const raw = fs.readFileSync(schemaPath, 'utf8');
  const sql = prepareBootstrapSql(raw);

  await connection.query(sql);
  logger.info('Schema applied successfully');
  return true;
};

module.exports = {
  resolveSchemaPath,
  prepareBootstrapSql,
  schemaTablesExist,
  runSchemaIfNeeded,
};
