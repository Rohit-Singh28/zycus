const { AppError } = require('../errors/AppError');
const { ProductStatus } = require('../types/product');
const { productSchema, stockUpdateSchema, orderSchema } = require('../validators/productValidator');
const productRepository = require('../repositories/productRepository');
const { enqueueInventoryEvent } = require('./inventoryAgent');

function calculateProductStatus(product) {
  const { stockLevel, reorderThreshold, demandVelocity } = product;

  if (stockLevel <= 0) {
    return ProductStatus.CRITICAL;
  }

  if (stockLevel <= reorderThreshold / 2) {
    return ProductStatus.LOW_STOCK;
  }

  if (demandVelocity >= 3) {
    return ProductStatus.DEMAND_SPIKE;
  }

  if (stockLevel <= reorderThreshold) {
    return ProductStatus.LOW_STOCK;
  }

  return ProductStatus.HEALTHY;
}

async function createProduct(input) {
  const parsed = productSchema.parse(input);
  return productRepository.create(parsed);
}

async function listProducts(filters = {}) {
  return productRepository.list(filters);
}

async function getProductById(productId) {
  const product = await productRepository.findById(productId);
  if (!product) {
    throw new AppError('Product not found', { code: 'PRODUCT_NOT_FOUND', statusCode: 404 });
  }
  return product;
}

async function updateStock(productId, body) {
  const parsed = stockUpdateSchema.parse(body);
  const product = await getProductById(productId);

  const nextStock = product.stockLevel + (parsed.adjustment ?? parsed.delta ?? 0);
  if (nextStock < 0) {
    throw new AppError('Stock cannot go below zero', { code: 'INVALID_STOCK_UPDATE', statusCode: 400 });
  }

  const nextStatus = calculateProductStatus({ ...product, stockLevel: nextStock });
  const updatedProduct = await productRepository.updateStock(productId, { stockLevel: nextStock, status: nextStatus });

  await productRepository.createInventorySnapshot({
    productId,
    stockLevel: nextStock,
    demandVelocity: updatedProduct.demandVelocity,
  });

  await productRepository.createInventoryTransaction({
    productId,
    quantity: parsed.adjustment ?? parsed.delta ?? 0,
    type: 'MANUAL_ADJUSTMENT',
  });

  const triggerReason = getTriggerReason(product, updatedProduct);
  if (triggerReason) enqueueInventoryEvent(updatedProduct, triggerReason).catch((error) => console.error('Inventory agent failed:', error.message));

  return updatedProduct;
}

async function createOrder(productId, body) {
  const parsed = orderSchema.parse(body);
  const product = await getProductById(productId);

  if (parsed.quantity > product.stockLevel) {
    throw new AppError('Insufficient stock for this order', { code: 'INSUFFICIENT_STOCK', statusCode: 400 });
  }

  const nextStock = product.stockLevel - parsed.quantity;
  const nextDemandVelocity = product.demandVelocity + (parsed.quantity / Math.max(product.stockLevel, 1)) * 0.5;
  const updatedProduct = await productRepository.updateStock(productId, {
    stockLevel: nextStock,
    demandVelocity: nextDemandVelocity,
    status: calculateProductStatus({ ...product, stockLevel: nextStock, demandVelocity: nextDemandVelocity }),
  });

  await productRepository.createInventorySnapshot({
    productId,
    stockLevel: nextStock,
    demandVelocity: updatedProduct.demandVelocity,
  });

  await productRepository.createInventoryTransaction({
    productId,
    quantity: -parsed.quantity,
    type: 'SALE',
  });

  const triggerReason = getTriggerReason(product, updatedProduct);
  if (triggerReason) enqueueInventoryEvent(updatedProduct, triggerReason).catch((error) => console.error('Inventory agent failed:', error.message));

  return updatedProduct;
}

function getTriggerReason(previousProduct, updatedProduct) {
  if (previousProduct.stockLevel > previousProduct.reorderThreshold
    && updatedProduct.stockLevel <= updatedProduct.reorderThreshold) {
    return 'INVENTORY_LOW';
  }

  if (previousProduct.demandVelocity < 3 && updatedProduct.demandVelocity >= 3) {
    return 'DEMAND_SPIKE';
  }

  return null;
}

module.exports = {
  createProduct,
  listProducts,
  getProductById,
  updateStock,
  createOrder,
  calculateProductStatus,
};
