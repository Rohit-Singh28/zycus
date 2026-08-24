const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');

function getMemoryUsers() {
  return globalThis.__stockpulseUsers || (globalThis.__stockpulseUsers = []);
}

function isInMemoryMode() {
  return process.env.NODE_ENV === 'test' || process.env.USE_IN_MEMORY_DB === 'true';
}

function sanitizeUser(user) {
  if (!user) return null;
  const safeUser = { ...user };
  delete safeUser.passwordHash;
  return safeUser;
}

async function createUser({ email, password, role = 'MERCHANDISER' }) {
  const passwordHash = await bcrypt.hash(password, 10);
  if (!isInMemoryMode()) {
    const user = await prisma.user.create({ data: { email, passwordHash, role } });
    return sanitizeUser(user);
  }

  const users = getMemoryUsers();
  const user = {
    id: `user-${users.length + 1}`,
    email,
    passwordHash,
    role,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  users.push(user);
  return sanitizeUser(user);
}

async function findByEmail(email) {
  if (!isInMemoryMode()) {
    return prisma.user.findUnique({ where: { email: String(email).toLowerCase() } });
  }
  return getMemoryUsers().find((user) => user.email.toLowerCase() === String(email).toLowerCase()) || null;
}

async function findById(id) {
  if (!isInMemoryMode()) return prisma.user.findUnique({ where: { id } });
  return getMemoryUsers().find((user) => user.id === id) || null;
}

module.exports = {
  createUser,
  findByEmail,
  findById,
  sanitizeUser,
};
