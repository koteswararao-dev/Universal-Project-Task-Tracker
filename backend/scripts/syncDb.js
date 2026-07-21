require('dotenv').config();
const { sequelize } = require('../src/models');

sequelize
  .sync({ alter: true })
  .then(() => {
    console.log('Database synced (alter)');
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
