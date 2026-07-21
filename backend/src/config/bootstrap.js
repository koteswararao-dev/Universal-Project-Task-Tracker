/**
 * Database bootstrap — runs automatically on every server start.
 *
 * Flow:
 *   Load .env → wait for MySQL → create DB → apply schema.sql (if needed)
 *   → seed (if empty) → ready for Sequelize
 */
const { sequelize } = require('../models');
const config = require('../config');
const logger = require('../utils/logger');
const {
  waitForMysql,
  ensureDatabase,
  createDatabaseConnection,
  formatMysqlError,
} = require('../utils/ensureDatabase');
const { runSchemaIfNeeded } = require('../utils/schemaRunner');
const { runSeedIfEmpty } = require('../services/seedService');

const bootstrap = async () => {
  logger.info('=== Database bootstrap started ===');

  try {
    logger.info('[1/5] Connecting to MySQL server...');
    await waitForMysql();
    logger.info('[1/5] MySQL server is reachable');

    logger.info('[2/5] Ensuring database exists...');
    await ensureDatabase();
    logger.info('[2/5] Database ensured');

    logger.info('[3/5] Checking schema...');
    const connection = await createDatabaseConnection({ multipleStatements: true });
    try {
      await runSchemaIfNeeded(connection, config.db.name, logger);
    } finally {
      await connection.end();
    }
    logger.info('[3/5] Schema check complete');

    logger.info('[4/5] Connecting via Sequelize...');
    await sequelize.authenticate();
    const { ProjectTeam, ProjectTeamMember, WorkflowStatus, Project } = require('../models');
    await ProjectTeam.sync();
    await ProjectTeamMember.sync();
    // Add tasks.team_id if missing (existing DBs)
    try {
      const [cols] = await sequelize.query(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tasks' AND COLUMN_NAME = 'team_id'`
      );
      if (!cols.length) {
        await sequelize.query('ALTER TABLE `tasks` ADD COLUMN `team_id` INT UNSIGNED NULL AFTER `project_id`');
        logger.info('Added tasks.team_id column');
      }
    } catch (e) {
      logger.warn('Could not ensure tasks.team_id', { message: e.message });
    }

    // Align workflow statuses with required set (New…Cancelled + Review)
    try {
      const { DEFAULT_WORKFLOW } = require('../constants');
      for (const s of DEFAULT_WORKFLOW) {
        await WorkflowStatus.findOrCreate({
          where: { project_id: null, slug: s.slug },
          defaults: s,
        });
      }
      const projects = await Project.findAll({ attributes: ['id'] });
      for (const p of projects) {
        for (const s of DEFAULT_WORKFLOW) {
          await WorkflowStatus.findOrCreate({
            where: { project_id: p.id, slug: s.slug },
            defaults: { ...s, project_id: p.id },
          });
        }
        // Rename legacy code_review → Review label if still present
        const legacy = await WorkflowStatus.findOne({
          where: { project_id: p.id, slug: 'code_review' },
        });
        if (legacy) {
          const review = await WorkflowStatus.findOne({
            where: { project_id: p.id, slug: 'review' },
          });
          if (review) {
            await sequelize.query(
              'UPDATE tasks SET status_id = :reviewId WHERE status_id = :legacyId',
              { replacements: { reviewId: review.id, legacyId: legacy.id } }
            );
          } else {
            await legacy.update({ name: 'Review', slug: 'review', color: '#9c27b0' });
          }
        }
      }
      const globalLegacy = await WorkflowStatus.findOne({
        where: { project_id: null, slug: 'code_review' },
      });
      if (globalLegacy) {
        const globalReview = await WorkflowStatus.findOne({
          where: { project_id: null, slug: 'review' },
        });
        if (!globalReview) {
          await globalLegacy.update({ name: 'Review', slug: 'review', color: '#9c27b0' });
        }
      }
      logger.info('Workflow statuses aligned');
    } catch (e) {
      logger.warn('Could not align workflow statuses', { message: e.message });
    }

    // Ensure Project Admin has projects.update
    try {
      const { Role, Permission, RolePermission } = require('../models');
      const pa = await Role.findOne({ where: { slug: 'project_admin' } });
      const perm = await Permission.findOne({ where: { slug: 'projects.update' } });
      if (pa && perm) {
        await RolePermission.findOrCreate({
          where: { role_id: pa.id, permission_id: perm.id },
        });
      }
    } catch (e) {
      logger.warn('Could not sync PA permissions', { message: e.message });
    }

    logger.info('[4/5] Sequelize connected');

    logger.info('[5/5] Checking seed data...');
    await runSeedIfEmpty();
    logger.info('[5/5] Seed check complete');

    logger.info('=== Database bootstrap finished ===');
  } catch (err) {
    const message = formatMysqlError(err);
    logger.error('Database bootstrap failed', {
      step: err.step || 'unknown',
      message,
      code: err.code,
    });
    logger.error('');
    logger.error('Fix: verify MySQL is running and backend/.env has correct credentials:');
    logger.error('  DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME');
    logger.error('');
    const exitError = new Error(message);
    exitError.isBootstrapError = true;
    throw exitError;
  }
};

module.exports = { bootstrap };
