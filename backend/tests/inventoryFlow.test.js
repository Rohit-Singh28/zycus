import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.LITELLM_BASE_URL = '';
process.env.LITELLM_API_KEY = '';

globalThis.__stockpulseProducts = [];
globalThis.__stockpulsePricingSuggestions = [];
globalThis.__stockpulseReorderSuggestions = [];
globalThis.__stockpulseSnapshots = [];
globalThis.__stockpulseTransactions = [];

const app = require('../src/app');
const { enqueueInventoryEvent } = require('../src/services/inventoryAgent');

async function registerAndLogin(email) {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ email, password: 'Password123!' });
  return response.body.data.token;
}

function product(id, overrides = {}) {
  return {
    id,
    sku: `FLOW-${id}`,
    name: `Flow ${id}`,
    category: 'Electronics',
    currentPrice: 100,
    stockLevel: 20,
    reorderThreshold: 10,
    demandVelocity: 1.5,
    status: 'HEALTHY',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

async function waitForSuggestions(productId, triggerReason) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const pricing = globalThis.__stockpulsePricingSuggestions.find((item) => item.productId === productId && item.triggerReason === triggerReason);
    const reorder = globalThis.__stockpulseReorderSuggestions.find((item) => item.productId === productId && item.triggerReason === triggerReason);
    if (pricing && reorder) return { pricing, reorder };
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('Timed out waiting for inventory agent suggestions');
}

describe('Inventory agent integration', () => {
  beforeEach(() => {
    globalThis.__stockpulseProducts.length = 0;
    globalThis.__stockpulsePricingSuggestions.length = 0;
    globalThis.__stockpulseReorderSuggestions.length = 0;
    globalThis.__stockpulseSnapshots.length = 0;
    globalThis.__stockpulseTransactions.length = 0;
  });

  it('creates fallback suggestions once when a sale crosses the reorder threshold', async () => {
    const token = await registerAndLogin('flow-low-stock@test.com');
    globalThis.__stockpulseProducts.push(product('low', { stockLevel: 11, reorderThreshold: 10 }));

    const response = await request(app)
      .post('/api/products/low/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 2 })
      .expect(201);

    expect(response.body.data.stockLevel).toBe(9);
    expect(response.body.data.status).toBe('LOW_STOCK');

    const suggestions = await waitForSuggestions('low', 'INVENTORY_LOW');
    expect(suggestions.pricing.status).toBe('PENDING');
    expect(suggestions.reorder.status).toBe('PENDING');

    await enqueueInventoryEvent(globalThis.__stockpulseProducts[0], 'INVENTORY_LOW');
    expect(globalThis.__stockpulsePricingSuggestions.filter((item) => item.productId === 'low' && item.status === 'PENDING')).toHaveLength(1);
    expect(globalThis.__stockpulseReorderSuggestions.filter((item) => item.productId === 'low' && item.status === 'PENDING')).toHaveLength(1);
  });

  it('creates demand-spike suggestions when a sale reaches the demand threshold', async () => {
    const token = await registerAndLogin('flow-demand-spike@test.com');
    globalThis.__stockpulseProducts.push(product('spike', {
      stockLevel: 10,
      reorderThreshold: 0,
      demandVelocity: 2.95,
    }));

    await request(app)
      .post('/api/products/spike/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 1 })
      .expect(201);

    const suggestions = await waitForSuggestions('spike', 'DEMAND_SPIKE');
    expect(suggestions.pricing.status).toBe('PENDING');
    expect(suggestions.reorder.status).toBe('PENDING');
  });

  it('accepts pricing, accepts reorder, and leaves rejected suggestions unchanged', async () => {
    const token = await registerAndLogin('flow-approval@test.com');
    const item = product('approval', { stockLevel: 5, reorderThreshold: 10 });
    globalThis.__stockpulseProducts.push(item);
    await enqueueInventoryEvent(item, 'INVENTORY_LOW');

    const pricing = globalThis.__stockpulsePricingSuggestions[0];
    const reorder = globalThis.__stockpulseReorderSuggestions[0];
    const originalPrice = item.currentPrice;
    const originalStock = item.stockLevel;

    await request(app)
      .patch(`/api/pricing-suggestions/${pricing.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'ACCEPTED' })
      .expect(200);
    expect(item.currentPrice).toBe(pricing.recommendedPrice);

    await request(app)
      .patch(`/api/reorder-suggestions/${reorder.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'ACCEPTED' })
      .expect(200);
    expect(item.stockLevel).toBe(originalStock + reorder.recommendedQuantity);
    expect(item.currentPrice).not.toBe(originalPrice);

    const rejected = {
      ...reorder,
      id: 'reorder-rejected',
      status: 'PENDING',
      recommendedQuantity: 99,
    };
    globalThis.__stockpulseReorderSuggestions.push(rejected);
    const stockBeforeReject = item.stockLevel;
    await request(app)
      .patch('/api/reorder-suggestions/reorder-rejected')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'REJECTED' })
      .expect(200);
    expect(item.stockLevel).toBe(stockBeforeReject);
  });
});
