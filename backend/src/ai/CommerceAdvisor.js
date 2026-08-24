const { AIAdvisor } = require('./AIAdvisor');
const { RuleBasedCommerceAdvisor } = require('./RuleBasedCommerceAdvisor');

class CommerceAdvisor {
  constructor({ aiAdvisor, fallbackAdvisor, timeoutMs } = {}) {
    this.aiAdvisor = aiAdvisor || new AIAdvisor(undefined, { timeoutMs });
    this.fallbackAdvisor = fallbackAdvisor || new RuleBasedCommerceAdvisor();
  }

  async recommendPricing(product, triggerReason, requestId) {
    return this._executeWithFallback(
      () => this.aiAdvisor.recommendPricing(product, triggerReason, requestId),
      () => this.fallbackAdvisor.recommendPricing(product, triggerReason),
    );
  }

  async recommendReorder(product, triggerReason, requestId) {
    return this._executeWithFallback(
      () => this.aiAdvisor.recommendReorder(product, triggerReason, requestId),
      () => this.fallbackAdvisor.recommendReorder(product, triggerReason),
    );
  }

  async _executeWithFallback(aiOperation, fallbackOperation) {
    try {
      const result = await aiOperation();
      return {
        ...result,
        source: 'AI',
      };
    } catch {
      const fallbackResult = await fallbackOperation();
      return {
        ...fallbackResult,
        source: 'FALLBACK',
      };
    }
  }
}

module.exports = {
  CommerceAdvisor,
};
