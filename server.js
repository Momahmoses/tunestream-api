'use strict';
require('dotenv').config();
const app = require('./src/app');
const { connect } = require('./src/config/firestore');
const logger = require('./src/utils/logger');
const PORT = process.env.PORT || 5012;
async function start() {
  await connect();
  app.listen(PORT, () => logger.info(`TuneStream API running on port ${PORT}`));
}
start().catch(err => { logger.error(err); process.exit(1); });
