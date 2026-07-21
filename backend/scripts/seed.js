/**
 * Manual seed — optional; automatic seed runs on server startup when DB is empty.
 * Run: npm run seed
 */
require('dotenv').config();
const { sequelize } = require('../src/models');
const { runSeed } = require('../src/services/seedService');
const config = require('../src/config');

async function main() {
  await sequelize.authenticate();
  await runSeed();
  console.log('Seed complete.');
  console.log(`Super Admin: ${config.seed.adminEmail} / ${config.seed.adminPassword}`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
