const prisma = require('../config/prisma');

function getPricingSuggestions() {
  return globalThis.__stockpulsePricingSuggestions || (globalThis.__stockpulsePricingSuggestions = []);
}

function getReorderSuggestions() {
  return globalThis.__stockpulseReorderSuggestions || (globalThis.__stockpulseReorderSuggestions = []);
}

function isInMemoryMode() {
  return process.env.NODE_ENV === 'test' || process.env.USE_IN_MEMORY_DB === 'true';
}

async function findPendingPricing(productId, triggerReason) {
  if (isInMemoryMode()) {
    return getPricingSuggestions().find((suggestion) => suggestion.productId === productId
      && suggestion.triggerReason === triggerReason && suggestion.status === 'PENDING') || null;
  }

  return prisma.pricingSuggestion.findFirst({
    where: { productId, triggerReason, status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
  });
}

async function findPendingReorder(productId, triggerReason) {
  if (isInMemoryMode()) {
    return getReorderSuggestions().find((suggestion) => suggestion.productId === productId
      && suggestion.triggerReason === triggerReason && suggestion.status === 'PENDING') || null;
  }

  return prisma.reorderSuggestion.findFirst({
    where: { productId, triggerReason, status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
  });
}

async function createPricing(data) {
  if (isInMemoryMode()) {
    const suggestions = getPricingSuggestions();
    const suggestion = {
      id: `pricing-${Date.now()}-${suggestions.length + 1}`,
      ...data,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    suggestions.push(suggestion);
    return suggestion;
  }

  return prisma.pricingSuggestion.create({ data });
}

async function createReorder(data) {
  if (isInMemoryMode()) {
    const suggestions = getReorderSuggestions();
    const suggestion = {
      id: `reorder-${Date.now()}-${suggestions.length + 1}`,
      ...data,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    suggestions.push(suggestion);
    return suggestion;
  }

  return prisma.reorderSuggestion.create({ data });
}

async function findPricingById(id) {
  if (isInMemoryMode()) return getPricingSuggestions().find((suggestion) => suggestion.id === id) || null;
  return prisma.pricingSuggestion.findUnique({ where: { id } });
}

async function findReorderById(id) {
  if (isInMemoryMode()) return getReorderSuggestions().find((suggestion) => suggestion.id === id) || null;
  return prisma.reorderSuggestion.findUnique({ where: { id } });
}

async function updatePricing(id, data) {
  if (isInMemoryMode()) {
    const suggestion = await findPricingById(id);
    if (!suggestion) return null;
    Object.assign(suggestion, data, { updatedAt: new Date().toISOString() });
    return suggestion;
  }
  return prisma.pricingSuggestion.update({ where: { id }, data });
}

async function updateReorder(id, data) {
  if (isInMemoryMode()) {
    const suggestion = await findReorderById(id);
    if (!suggestion) return null;
    Object.assign(suggestion, data, { updatedAt: new Date().toISOString() });
    return suggestion;
  }
  return prisma.reorderSuggestion.update({ where: { id }, data });
}

module.exports = {
  findPendingPricing,
  findPendingReorder,
  createPricing,
  createReorder,
  findPricingById,
  findReorderById,
  updatePricing,
  updateReorder,
};
