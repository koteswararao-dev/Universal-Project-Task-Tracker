/**
 * Winston logger — structured logs for production observability.
 */
const winston = require('winston');
const config = require('../config');

const logger = winston.createLogger({
  level: config.isProd ? 'info' : 'debug',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'upt-tracker' },
  transports: [
    new winston.transports.Console({
      format: config.isProd
        ? winston.format.json()
        : winston.format.combine(winston.format.colorize(), winston.format.simple()),
    }),
  ],
});

module.exports = logger;
