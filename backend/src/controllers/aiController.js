const { CommerceAdvisor } = require('../ai/CommerceAdvisor');
const { RuleBasedCommerceAdvisor } = require('../ai/RuleBasedCommerceAdvisor');
const { AIAdvisor } = require('../ai/AIAdvisor');
const { successResponse } = require('../utils/response');

const commerceAdvisor = new CommerceAdvisor({
  aiAdvisor: new AIAdvisor(),
  fallbackAdvisor: new RuleBasedCommerceAdvisor(),
});

async function suggestPricing(req, res, next) {
  try {
    const { product, triggerReason, requestId } = req.body || {};
    if (!product) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Product payload is required',
          details: {},
        },
      });
    }

    const result = await commerceAdvisor.recommendPricing(product, triggerReason || 'INVENTORY_LOW', requestId);
    return res.json(successResponse(result));
  } catch (error) {
    return next(error);
  }
}

async function suggestReorder(req, res, next) {
  try {
    const { product, triggerReason, requestId } = req.body || {};
    if (!product) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Product payload is required',
          details: {},
        },
      });
    }

    const result = await commerceAdvisor.recommendReorder(product, triggerReason || 'INVENTORY_LOW', requestId);
    return res.json(successResponse(result));
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  suggestPricing,
  suggestReorder,
};
