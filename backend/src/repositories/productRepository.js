const prisma = require('../config/prisma');

function getMemoryStore() {
  return globalThis.__stockpulseProducts || (globalThis.__stockpulseProducts = []);
}

function getMemorySnapshots() {
  return globalThis.__stockpulseSnapshots || (globalThis.__stockpulseSnapshots = []);
}

function getMemoryTransactions() {
  return globalThis.__stockpulseTransactions || (globalThis.__stockpulseTransactions = []);
}

function withMemorySuggestions(product) {
  return {
    ...product,
    pricingSuggestions: (globalThis.__stockpulsePricingSuggestions || []).filter((suggestion) => suggestion.productId === product.id),
    reorderSuggestions: (globalThis.__stockpulseReorderSuggestions || []).filter((suggestion) => suggestion.productId === product.id),
  };
}

function isInMemoryMode() {
  return process.env.NODE_ENV === 'test' || process.env.USE_IN_MEMORY_DB === 'true';
}

async function create(data) {
  if (isInMemoryMode()) {
    const memoryStore = getMemoryStore();
    const item = {
      id: `prod-${memoryStore.length + 1}`,
      ...data,
      status: data.status || 'HEALTHY',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    memoryStore.push(item);
    return item;
  }

  return prisma.product.create({
    data: {
      ...data,
      status: 'HEALTHY',
    },
  });
}

async function list(filters = {}) {
  if (isInMemoryMode()) {
    return getMemoryStore().filter((product) => {
      if (filters.category && product.category !== filters.category) return false;
      if (filters.status && product.status !== filters.status) return false;
      return true;
    }).map(withMemorySuggestions);
  }

  const { status, category } = filters;

  return prisma.product.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(category ? { category } : {}),
    },
    include: { pricingSuggestions: true, reorderSuggestions: true },
    orderBy: [{ createdAt: 'desc' }],
  });
}

async function findById(productId) {
  if (isInMemoryMode()) {
    const product = getMemoryStore().find((item) => item.id === productId) || null;
    return product ? withMemorySuggestions(product) : null;
  }

  return prisma.product.findUnique({
    where: { id: productId },
    include: { pricingSuggestions: true, reorderSuggestions: true },
  });
}

async function updateStock(productId, data) {
  if (isInMemoryMode()) {
    const memoryStore = getMemoryStore();
    const item = memoryStore.find((product) => product.id === productId);
    if (!item) return null;
    Object.assign(item, data, { updatedAt: new Date().toISOString() });
    return item;
  }

  return prisma.product.update({
    where: { id: productId },
    data: {
      ...data,
      updatedAt: new Date(),
    },
  });
}

async function createInventorySnapshot(data) {
  if (isInMemoryMode()) {
    const memorySnapshots = getMemorySnapshots();
    const snapshot = {
      id: `snap-${Date.now()}-${memorySnapshots.length + 1}`,
      ...data,
      createdAt: new Date().toISOString(),
    };
    memorySnapshots.push(snapshot);
    return snapshot;
  }

  return prisma.inventorySnapshot.create({
    data,
  });
}

async function createInventoryTransaction({ productId, quantity, type }) {
  if (isInMemoryMode()) {
    const memoryTransactions = getMemoryTransactions();
    const transaction = {
      id: `txn-${Date.now()}-${memoryTransactions.length + 1}`,
      productId,
      quantity,
      type,
      createdAt: new Date().toISOString(),
    };
    memoryTransactions.push(transaction);
    return transaction;
  }

  return prisma.inventoryTransaction.create({
    data: {
      productId,
      quantity,
      type,
    },
  });
}

module.exports = {
  create,
  list,
  findById,
  updateStock,
  createInventorySnapshot,
  createInventoryTransaction,
};
