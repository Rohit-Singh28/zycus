const { errorResponse } = require('../utils/response');
const { AppError } = require('../errors/AppError');

function notFoundHandler(req, res) {
  res.status(404).json(errorResponse('NOT_FOUND', 'Route not found', { path: req.originalUrl }));
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json(errorResponse(err.code, err.message, err.details));
  }

  if (err && err.name === 'ZodError') {
    return res.status(400).json(errorResponse('VALIDATION_ERROR', 'Invalid request payload', {
      issues: err.issues.map((issue) => ({
        path: issue.path,
        message: issue.message,
      })),
    }));
  }

  console.error(err);

  return res.status(500).json(errorResponse('INTERNAL_SERVER_ERROR', 'Something went wrong', {}));
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
