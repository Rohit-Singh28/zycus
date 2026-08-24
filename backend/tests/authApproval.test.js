import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

const app = require('../src/app');

async function registerAndLogin(email = 'alice@test.com', password = 'Password123!') {
  const registerRes = await request(app)
    .post('/api/auth/register')
    .send({ email, password });

  expect(registerRes.body.success).toBe(true);
  return registerRes.body.data.token;
}

describe('Auth and approval', () => {
  beforeEach(() => {
    globalThis.__stockpulseUsers = [];
    globalThis.__stockpulseProducts = [];
    globalThis.__stockpulsePricingSuggestions = [];
    globalThis.__stockpulseReorderSuggestions = [];
    globalThis.__stockpulseSnapshots = [];
    globalThis.__stockpulseTransactions = [];
  });

  it('registers a user and returns current user info', async () => {
    const token = await registerAndLogin();

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(meRes.body.success).toBe(true);
    expect(meRes.body.data.email).toBe('alice@test.com');
  });

  it('requires authentication for stock updates', async () => {
    globalThis.__stockpulseProducts.push({
      id: 'prod-auth-1',
      sku: 'SKU-AUTH-1',
      name: 'Auth Product',
      category: 'Electronics',
      currentPrice: 50,
      stockLevel: 10,
      reorderThreshold: 5,
      demandVelocity: 2,
      status: 'HEALTHY',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const response = await request(app)
      .patch('/api/products/prod-auth-1/stock')
      .send({ adjustment: 3, reason: 'restock' })
      .expect(401);

    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('accepts a pricing suggestion and updates the product price', async () => {
    const token = await registerAndLogin('merch@test.com', 'Password123!');
    globalThis.__stockpulseProducts.push({
      id: 'prod-price-1',
      sku: 'SKU-PRICE-1',
      name: 'Price Product',
      category: 'Electronics',
      currentPrice: 40,
      stockLevel: 15,
      reorderThreshold: 8,
      demandVelocity: 2.4,
      status: 'HEALTHY',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    globalThis.__stockpulsePricingSuggestions.push({
      id: 'pricing-suggest-1',
      productId: 'prod-price-1',
      currentPrice: 40,
      recommendedPrice: 48,
      direction: 'INCREASE',
      confidence: 0.9,
      reasoning: 'Inventory is low.',
      status: 'PENDING',
      triggerReason: 'INVENTORY_LOW',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const res = await request(app)
      .patch('/api/pricing-suggestions/pricing-suggest-1')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'ACCEPTED' })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ACCEPTED');
    expect(res.body.data.product.currentPrice).toBe(48);
  });

  it('rejects a reorder suggestion without changing stock', async () => {
    const token = await registerAndLogin('ops@test.com', 'Password123!');
    globalThis.__stockpulseProducts.push({
      id: 'prod-reorder-1',
      sku: 'SKU-REORDER-1',
      name: 'Reorder Product',
      category: 'Home Goods',
      currentPrice: 25,
      stockLevel: 6,
      reorderThreshold: 10,
      demandVelocity: 3,
      status: 'LOW_STOCK',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    globalThis.__stockpulseReorderSuggestions.push({
      id: 'reorder-suggest-1',
      productId: 'prod-reorder-1',
      currentStock: 6,
      recommendedQuantity: 12,
      leadTimeDays: 7,
      confidence: 0.85,
      reasoning: 'Need extra coverage.',
      status: 'PENDING',
      triggerReason: 'INVENTORY_LOW',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const res = await request(app)
      .patch('/api/reorder-suggestions/reorder-suggest-1')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'REJECTED' })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('REJECTED');
    expect(res.body.data.product.stockLevel).toBe(6);
  });

  it('blocks processing an already processed suggestion', async () => {
    const token = await registerAndLogin('done@test.com', 'Password123!');
    globalThis.__stockpulseProducts.push({
      id: 'prod-processed-1',
      sku: 'SKU-PROCESSED-1',
      name: 'Processed Product',
      category: 'Electronics',
      currentPrice: 30,
      stockLevel: 12,
      reorderThreshold: 6,
      demandVelocity: 2,
      status: 'HEALTHY',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    globalThis.__stockpulsePricingSuggestions.push({
      id: 'pricing-suggest-processed',
      productId: 'prod-processed-1',
      currentPrice: 30,
      recommendedPrice: 36,
      direction: 'INCREASE',
      confidence: 0.8,
      reasoning: 'Already handled.',
      status: 'ACCEPTED',
      triggerReason: 'INVENTORY_LOW',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const response = await request(app)
      .patch('/api/pricing-suggestions/pricing-suggest-processed')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'REJECTED' })
      .expect(409);

    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('SUGGESTION_ALREADY_PROCESSED');
  });
});
