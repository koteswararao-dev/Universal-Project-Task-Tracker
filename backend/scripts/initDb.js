/**
 * Manual DB init — optional; same flow as server startup bootstrap.
 * Run: npm run db:init
 */
require('dotenv').config();
const { bootstrap } = require('../src/config/bootstrap');

bootstrap()
  .then(() => {
    console.log('Database initialization complete.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Database initialization failed:', err.message);
    process.exit(1);
  });
