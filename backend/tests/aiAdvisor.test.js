import { describe, it, expect } from 'vitest';

import { AIAdvisor } from '../src/ai/AIAdvisor.js';
import { CommerceAdvisor } from '../src/ai/CommerceAdvisor.js';
import { RuleBasedCommerceAdvisor } from '../src/ai/RuleBasedCommerceAdvisor.js';

const sampleProduct = {
  name: 'Eco Bottle',
  category: 'Home Goods',
  currentPrice: 49.99,
  stockLevel: 8,
  reorderThreshold: 20,
  demandVelocity: 4.2,
  categoryAverageVelocity: 2.6,
  triggerReason: 'INVENTORY_LOW',
};

describe('AI commerce advisor', () => {
  it('returns a successful AI pricing recommendation', async () => {
    const provider = {
      generateRecommendation: async () => ({
        recommendedPrice: 54.99,
        direction: 'INCREASE',
        confidence: 0.82,
        reasoning: 'Inventory is below target and demand is elevated.',
      }),
    };

    const advisor = new CommerceAdvisor({
      aiAdvisor: new AIAdvisor(provider),
      fallbackAdvisor: new RuleBasedCommerceAdvisor(),
    });

    const result = await advisor.recommendPricing(sampleProduct, 'INVENTORY_LOW');

    expect(result.source).toBe('AI');
    expect(result.recommendedPrice).toBe(54.99);
    expect(result.direction).toBe('INCREASE');
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.reasoning).toContain('Inventory');
  });

  it('falls back when the AI response is malformed', async () => {
    const provider = {
      generateRecommendation: async () => {
        throw new Error('Malformed JSON');
      },
    };

    const advisor = new CommerceAdvisor({
      aiAdvisor: new AIAdvisor(provider),
      fallbackAdvisor: new RuleBasedCommerceAdvisor(),
    });

    const result = await advisor.recommendPricing(sampleProduct, 'INVENTORY_LOW');

    expect(result.source).toBe('FALLBACK');
    expect(result.recommendedPrice).toBeGreaterThan(0);
    expect(result.direction).toBeTruthy();
  });

  it('falls back when the AI request times out', async () => {
    const provider = {
      generateRecommendation: async () => {
        await new Promise((resolve) => setTimeout(resolve, 120));
        throw new Error('timeout');
      },
    };

    const advisor = new CommerceAdvisor({
      aiAdvisor: new AIAdvisor(provider, { timeoutMs: 25 }),
      fallbackAdvisor: new RuleBasedCommerceAdvisor(),
    });

    const result = await advisor.recommendPricing(sampleProduct, 'DEMAND_SPIKE');

    expect(result.source).toBe('FALLBACK');
    expect(result.reasoning).toBeTruthy();
  });

  it('falls back when the provider throws an HTTP or quota error', async () => {
    const provider = {
      generateRecommendation: async () => {
        throw new Error('Quota exceeded');
      },
    };

    const advisor = new CommerceAdvisor({
      aiAdvisor: new AIAdvisor(provider),
      fallbackAdvisor: new RuleBasedCommerceAdvisor(),
    });

    const result = await advisor.recommendReorder(sampleProduct, 'DEMAND_SPIKE');

    expect(result.source).toBe('FALLBACK');
    expect(result.recommendedQuantity).toBeGreaterThan(0);
  });

  it('returns a fallback recommendation when AI is unavailable', async () => {
    const advisor = new CommerceAdvisor({
      aiAdvisor: new AIAdvisor({ generateRecommendation: async () => { throw new Error('AI unavailable'); } }),
      fallbackAdvisor: new RuleBasedCommerceAdvisor(),
    });

    const result = await advisor.recommendReorder(sampleProduct, 'INVENTORY_LOW');

    expect(result.source).toBe('FALLBACK');
    expect(result.recommendedQuantity).toBeGreaterThanOrEqual(1);
    expect(result.confidence).toBeGreaterThan(0);
  });
});
