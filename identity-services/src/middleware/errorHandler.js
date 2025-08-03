const logger = require ('../utils/logger');

const errorHandler = (err, req, res, next) => {
  logger.error (err.stack);

  res.status (err.status || 500).json ({
    message: err.message || 'internal service error',
  });
};
module.exports = errorHandler;
