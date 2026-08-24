const { z } = require('zod');
const { LiteLLMProvider } = require('./LiteLLMProvider');

const pricingSchema = z.object({
  recommendedPrice: z.number().positive('Recommended price must be positive'),
  direction: z.enum(['INCREASE', 'DECREASE', 'HOLD']),
  confidence: z.number().min(0, 'Confidence cannot be below 0').max(1, 'Confidence cannot exceed 1'),
  reasoning: z.string().trim().min(1, 'Reasoning is required'),
});

const reorderSchema = z.object({
  recommendedQuantity: z.number().int('Recommended quantity must be an integer').refine((value) => value >= 1, 'Recommended quantity must be at least 1'),
  confidence: z.number().min(0, 'Confidence cannot be below 0').max(1, 'Confidence cannot exceed 1'),
  reasoning: z.string().trim().min(1, 'Reasoning is required'),
});

function validatePricingResponse(raw, product) {
  const parsed = pricingSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid AI pricing response: ${parsed.error.issues.map((issue) => issue.message).join(', ')}`);
  }

  const { recommendedPrice } = parsed.data;
  const minReasonablePrice = Number(product.currentPrice || 0) * 0.1;
  const maxReasonablePrice = Number(product.currentPrice || 0) * 10;

  if (recommendedPrice < minReasonablePrice || recommendedPrice > maxReasonablePrice) {
    throw new Error('Recommended price is unreasonable for the current product.');
  }

  return parsed.data;
}

function validateReorderResponse(raw) {
  const parsed = reorderSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid AI reorder response: ${parsed.error.issues.map((issue) => issue.message).join(', ')}`);
  }
  return parsed.data;
}

class AIAdvisor {
  constructor(provider, options = {}) {
    this.provider = provider || new LiteLLMProvider(options);
    this.timeoutMs = options.timeoutMs || 5000;
    if (this.provider && this.provider.timeoutMs === undefined && options.timeoutMs) {
      this.provider.timeoutMs = options.timeoutMs;
    }
  }

  async recommendPricing(product, triggerReason, requestId) {
    const payload = {
      product,
      triggerReason,
      requestId,
      recommendationType: 'pricing',
    };

    const result = await this.provider.generateRecommendation(payload);
    return validatePricingResponse(result, product);
  }

  async recommendReorder(product, triggerReason, requestId) {
    const payload = {
      product,
      triggerReason,
      requestId,
      recommendationType: 'reorder',
    };

    const result = await this.provider.generateRecommendation(payload);
    return validateReorderResponse(result);
  }
}

module.exports = {
  AIAdvisor,
  pricingSchema,
  reorderSchema,
  validatePricingResponse,
  validateReorderResponse,
};
