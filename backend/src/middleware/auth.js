const jwt = require('jsonwebtoken');
const { AppError } = require('../errors/AppError');
const userRepository = require('../repositories/userRepository');

const JWT_SECRET = process.env.JWT_SECRET || 'local-dev-only-secret-key';

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      throw new AppError('Authentication required', { code: 'UNAUTHORIZED', statusCode: 401 });
    }

    const payload = jwt.verify(token, JWT_SECRET);
    const user = await userRepository.findById(payload.sub);
    if (!user) {
      throw new AppError('User not found', { code: 'UNAUTHORIZED', statusCode: 401 });
    }

    req.user = userRepository.sanitizeUser(user);
    next();
  } catch (error) {
    if (error && error.name === 'JsonWebTokenError') {
      return next(new AppError('Invalid or expired token', { code: 'UNAUTHORIZED', statusCode: 401 }));
    }
    return next(error);
  }
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', { code: 'UNAUTHORIZED', statusCode: 401 }));
    }

    if (req.user.role !== role) {
      return next(new AppError('Insufficient permissions', { code: 'FORBIDDEN', statusCode: 403 }));
    }

    return next();
  };
}

module.exports = {
  authenticate,
  requireRole,
};
