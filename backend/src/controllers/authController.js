const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { AppError } = require('../errors/AppError');
const userRepository = require('../repositories/userRepository');
const { successResponse } = require('../utils/response');

const JWT_SECRET = process.env.JWT_SECRET || 'local-dev-only-secret-key';

function issueToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

async function register(req, res, next) {
  try {
    const { email, password, role } = req.body || {};
    if (!email || !password) {
      throw new AppError('Email and password are required', { code: 'VALIDATION_ERROR', statusCode: 400 });
    }

    const existingUser = await userRepository.findByEmail(email);
    if (existingUser) {
      throw new AppError('User already exists', { code: 'USER_EXISTS', statusCode: 409 });
    }

    const user = await userRepository.createUser({ email, password, role: role || 'MERCHANDISER' });
    const token = issueToken(user);

    return res.status(201).json(successResponse({ token, user }));
  } catch (error) {
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      throw new AppError('Email and password are required', { code: 'VALIDATION_ERROR', statusCode: 400 });
    }

    const user = await userRepository.findByEmail(email);
    if (!user) {
      throw new AppError('Invalid credentials', { code: 'INVALID_CREDENTIALS', statusCode: 401 });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid credentials', { code: 'INVALID_CREDENTIALS', statusCode: 401 });
    }

    const token = issueToken(user);
    return res.json(successResponse({ token, user: userRepository.sanitizeUser(user) }));
  } catch (error) {
    return next(error);
  }
}

async function logout(req, res) {
  return res.json(successResponse({ loggedOut: true }));
}

async function me(req, res) {
  return res.json(successResponse(req.user));
}

module.exports = {
  register,
  login,
  logout,
  me,
};
