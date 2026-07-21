/**
 * HTTP server entry point.
 *
 * Startup: load .env → bootstrap DB → start Express
 */
require('dotenv').config();

const app = require('./app');
const config = require('./config');
const logger = require('./utils/logger');
const { bootstrap } = require('./config/bootstrap');

const start = async () => {
  try {
    await bootstrap();

    const server = app.listen(config.port, () => {
      logger.info(`${config.appName} API listening on port ${config.port}`);
      logger.info(`Health: http://localhost:${config.port}/health`);
      logger.info(`Login: ${config.seed.adminEmail} / (see SEED_ADMIN_PASSWORD in .env)`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        logger.error(
          `Port ${config.port} is already in use. Stop the other process or change PORT in .env.`
        );
        logger.error(
          `Windows: netstat -ano | findstr :${config.port}  then  taskkill /PID <pid> /F`
        );
      } else {
        logger.error('Server failed to start', { err: err.message });
      }
      process.exit(1);
    });
  } catch (err) {
    logger.error('Failed to start server', { err: err.message });
    process.exit(1);
  }
};

start();
