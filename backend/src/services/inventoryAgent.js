const { CommerceAdvisor } = require('../ai/CommerceAdvisor');
const { AIAdvisor } = require('../ai/AIAdvisor');
const { RuleBasedCommerceAdvisor } = require('../ai/RuleBasedCommerceAdvisor');
const suggestionRepository = require('../repositories/suggestionRepository');

const commerceAdvisor = new CommerceAdvisor({
  aiAdvisor: new AIAdvisor(),
  fallbackAdvisor: new RuleBasedCommerceAdvisor(),
});

const eventLocks = new Map();

function enqueueInventoryEvent(product, triggerReason) {
  const key = `${product.id}:${triggerReason}`;
  if (eventLocks.has(key)) return eventLocks.get(key);

  const job = new Promise((resolve) => {
    globalThis.setImmediate(async () => {
      try {
        await processInventoryEvent(product, triggerReason);
      } finally {
        eventLocks.delete(key);
        resolve();
      }
    });
  });

  eventLocks.set(key, job);
  return job;
}

async function processInventoryEvent(product, triggerReason) {
  const [pricing, reorder] = await Promise.all([
    suggestionRepository.findPendingPricing(product.id, triggerReason),
    suggestionRepository.findPendingReorder(product.id, triggerReason),
  ]);

  const [pricingResult, reorderResult] = await Promise.all([
    pricing ? Promise.resolve(pricing) : commerceAdvisor.recommendPricing(product, triggerReason),
    reorder ? Promise.resolve(reorder) : commerceAdvisor.recommendReorder(product, triggerReason),
  ]);

  if (!pricing) {
    await suggestionRepository.createPricing({
      productId: product.id,
      currentPrice: product.currentPrice,
      recommendedPrice: pricingResult.recommendedPrice,
      direction: pricingResult.direction,
      confidence: pricingResult.confidence,
      reasoning: pricingResult.reasoning,
      triggerReason,
    });
  }

  if (!reorder) {
    await suggestionRepository.createReorder({
      productId: product.id,
      currentStock: product.stockLevel,
      recommendedQuantity: reorderResult.recommendedQuantity,
      leadTimeDays: reorderResult.leadTimeDays || 7,
      confidence: reorderResult.confidence,
      reasoning: reorderResult.reasoning,
      triggerReason,
    });
  }
}

module.exports = {
  enqueueInventoryEvent,
  processInventoryEvent,
};
