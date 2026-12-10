/**
 * HOUSE OF JEWELUX — Vercel Serverless API Gateway
 * Mounts the master Express application on /api routes
 */

// Preview deployments must fail closed before loading the application or any
// production-scoped credentials. A preview backend can be enabled only after
// separate services and credentials have been verified.
if (process.env.VERCEL && process.env.VERCEL_ENV !== 'production') {
  module.exports = (_req, res) => {
    res.status(503).json({ success: false, error: 'Preview only: orders, payments and account services are disabled.' });
  };
} else {
  module.exports = require('../server/app');
}
