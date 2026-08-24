const { AppError } = require('../errors/AppError');
const productRepository = require('../repositories/productRepository');
const suggestionRepository = require('../repositories/suggestionRepository');
const { successResponse } = require('../utils/response');

async function updatePricingSuggestion(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    const suggestion = await suggestionRepository.findPricingById(id);

    if (!suggestion) {
      throw new AppError('Pricing suggestion not found', { code: 'PRICING_SUGGESTION_NOT_FOUND', statusCode: 404 });
    }

    if (suggestion.status !== 'PENDING') {
      throw new AppError('Suggestion already processed', { code: 'SUGGESTION_ALREADY_PROCESSED', statusCode: 409 });
    }

    if (!['ACCEPTED', 'REJECTED'].includes(status)) {
      throw new AppError('Status must be ACCEPTED or REJECTED', { code: 'VALIDATION_ERROR', statusCode: 400 });
    }

    const statusData = {
      status,
      ...(status === 'ACCEPTED' ? { acceptedAt: new Date() } : { rejectedAt: new Date() }),
    };
    const updatedSuggestion = await suggestionRepository.updatePricing(id, statusData);
    Object.assign(suggestion, updatedSuggestion);

    if (status === 'ACCEPTED') {
      const product = await productRepository.findById(suggestion.productId);
      if (!product) {
        throw new AppError('Product not found', { code: 'PRODUCT_NOT_FOUND', statusCode: 404 });
      }

      const updatedProduct = await productRepository.updateStock(product.id, {
        currentPrice: suggestion.recommendedPrice,
      });
      suggestion.acceptedAt = new Date().toISOString();
      suggestion.product = updatedProduct;
    } else {
      suggestion.rejectedAt = new Date().toISOString();
    }

    return res.json(successResponse({ ...suggestion, product: await productRepository.findById(suggestion.productId) }));
  } catch (error) {
    return next(error);
  }
}

async function updateReorderSuggestion(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    const suggestion = await suggestionRepository.findReorderById(id);

    if (!suggestion) {
      throw new AppError('Reorder suggestion not found', { code: 'REORDER_SUGGESTION_NOT_FOUND', statusCode: 404 });
    }

    if (suggestion.status !== 'PENDING') {
      throw new AppError('Suggestion already processed', { code: 'SUGGESTION_ALREADY_PROCESSED', statusCode: 409 });
    }

    if (!['ACCEPTED', 'REJECTED'].includes(status)) {
      throw new AppError('Status must be ACCEPTED or REJECTED', { code: 'VALIDATION_ERROR', statusCode: 400 });
    }

    const statusData = {
      status,
      ...(status === 'ACCEPTED' ? { acceptedAt: new Date() } : { rejectedAt: new Date() }),
    };
    const updatedSuggestion = await suggestionRepository.updateReorder(id, statusData);
    Object.assign(suggestion, updatedSuggestion);

    if (status === 'ACCEPTED') {
      const product = await productRepository.findById(suggestion.productId);
      if (!product) {
        throw new AppError('Product not found', { code: 'PRODUCT_NOT_FOUND', statusCode: 404 });
      }

      const nextStock = product.stockLevel + suggestion.recommendedQuantity;
      const updatedProduct = await productRepository.updateStock(product.id, { stockLevel: nextStock });
      await productRepository.createInventorySnapshot({
        productId: product.id,
        stockLevel: nextStock,
        demandVelocity: updatedProduct.demandVelocity,
      });
      await productRepository.createInventoryTransaction({
        productId: product.id,
        quantity: suggestion.recommendedQuantity,
        type: 'REORDER_ACCEPTED',
      });
      suggestion.acceptedAt = new Date().toISOString();
      suggestion.product = updatedProduct;
    } else {
      suggestion.rejectedAt = new Date().toISOString();
    }

    return res.json(successResponse({ ...suggestion, product: await productRepository.findById(suggestion.productId) }));
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  updatePricingSuggestion,
  updateReorderSuggestion,
};
