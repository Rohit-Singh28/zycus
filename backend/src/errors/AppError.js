class AppError extends Error {
  constructor(message, { code = 'APP_ERROR', statusCode = 500, details = {} } = {}) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

module.exports = { AppError };
