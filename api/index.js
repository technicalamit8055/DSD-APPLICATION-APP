const serverless = require('serverless-http');
const app = require('../app');

const handler = serverless(app);

module.exports = app;
module.exports.handler = handler;
