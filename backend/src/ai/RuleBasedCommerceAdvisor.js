class RuleBasedCommerceAdvisor {
  recommendPricing(product, triggerReason) {
    const currentPrice = Number(product.currentPrice) || 0;

    let recommendedPrice = currentPrice;
    let direction = 'HOLD';
    let reasoning = 'Fallback pricing recommendation based on current price and trigger signal.';

    if (triggerReason === 'INVENTORY_LOW') {
      recommendedPrice = currentPrice * 1.08;
      direction = 'INCREASE';
      reasoning = 'Inventory is low, so the fallback price increases slightly to protect margin while supporting demand.';
    } else if (triggerReason === 'DEMAND_SPIKE') {
      recommendedPrice = currentPrice * 1.12;
      direction = 'INCREASE';
      reasoning = 'Demand is elevated, so the fallback price increases to reflect stronger market pull.';
    } else if (triggerReason === 'LOW_STOCK') {
      recommendedPrice = currentPrice * 0.98;
      direction = 'DECREASE';
      reasoning = 'Stock is under pressure, so the fallback price nudges downward to improve sell-through.';
    }

    return {
      recommendedPrice: Number(recommendedPrice.toFixed(2)),
      direction,
      confidence: 0.62,
      reasoning,
    };
  }

  recommendReorder(product, triggerReason) {
    const targetGap = Math.max(product.reorderThreshold - product.stockLevel, 0);
    const demandMultiplier = triggerReason === 'DEMAND_SPIKE' ? 1.6 : 1.3;
    const recommendedQuantity = Math.max(1, Math.ceil((targetGap || product.reorderThreshold) * demandMultiplier));

    return {
      recommendedQuantity,
      confidence: 0.6,
      reasoning: 'Fallback reorder recommendation uses the stock gap and demand velocity to protect coverage.',
    };
  }
}

module.exports = {
  RuleBasedCommerceAdvisor,
};
