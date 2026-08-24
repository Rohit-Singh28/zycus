import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

process.env.NODE_ENV = 'test';

globalThis.__stockpulseProducts = [];
globalThis.__stockpulseSnapshots = [];
globalThis.__stockpulseTransactions = [];

const app = require('../src/app');

async function registerAndLogin(email = 'alice@test.com', password = 'Password123!') {
  const registerRes = await request(app)
    .post('/api/auth/register')
    .send({ email, password });

  expect(registerRes.body.success).toBe(true);
  return registerRes.body.data.token;
}

const productPayload = {
  sku: 'TEST-1001',
  name: 'Test Product',
  category: 'Electronics',
  currentPrice: 199.99,
  stockLevel: 25,
  reorderThreshold: 10,
  demandVelocity: 1.5,
  status: 'HEALTHY',
};

describe('Product API', () => {
  beforeEach(() => {
    globalThis.__stockpulseProducts.length = 0;
    globalThis.__stockpulseSnapshots.length = 0;
    globalThis.__stockpulseTransactions.length = 0;
  });

  it('creates a product', async () => {
    const response = await request(app)
      .post('/api/products')
      .send(productPayload)
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({ sku: productPayload.sku, name: productPayload.name });
  });

  it('lists products and applies filters', async () => {
    globalThis.__stockpulseProducts.push({
      id: 'prod-1',
      ...productPayload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const response = await request(app)
      .get('/api/products?category=Electronics&status=HEALTHY')
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data[0].category).toBe('Electronics');
  });

  it('supports the legacy listProducts alias route', async () => {
    globalThis.__stockpulseProducts.push({
      id: 'prod-list-alias',
      ...productPayload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const response = await request(app)
      .get('/api/listProducts')
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data)).toBe(true);
  });

  it('supports the AI pricing endpoint with authentication', async () => {
    const token = await registerAndLogin('pricing@test.com', 'Password123!');

    const response = await request(app)
      .post('/api/ai/pricing')
      .set('Authorization', `Bearer ${token}`)
      .send({
        product: {
          ...productPayload,
          currentPrice: 49.99,
          stockLevel: 8,
          reorderThreshold: 20,
          demandVelocity: 4.2,
          categoryAverageVelocity: 2.6,
        },
        triggerReason: 'INVENTORY_LOW',
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveProperty('recommendedPrice');
    expect(response.body.data).toHaveProperty('source');
  });

  it('supports the product pricing suggestion route with authentication', async () => {
    const token = await registerAndLogin('pricing-route@test.com', 'Password123!');

    globalThis.__stockpulseProducts.push({
      id: 'prod-2',
      ...productPayload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const response = await request(app)
      .get('/api/products/prod-2/suggest-pricing')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveProperty('recommendedPrice');
  });

  it('supports the product reorder suggestion route with authentication', async () => {
    const token = await registerAndLogin('reorder-route@test.com', 'Password123!');

    globalThis.__stockpulseProducts.push({
      id: 'prod-reorder',
      ...productPayload,
      stockLevel: 7,
      reorderThreshold: 18,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const response = await request(app)
      .get('/api/products/prod-reorder/suggest-reorder')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveProperty('recommendedQuantity');
  });

  it('gets a product by id', async () => {
    globalThis.__stockpulseProducts.push({
      id: 'prod-3',
      ...productPayload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const response = await request(app)
      .get('/api/products/prod-3')
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.id).toBe('prod-3');
  });

  it('updates stock with authentication', async () => {
    const token = await registerAndLogin('stock@test.com', 'Password123!');

    globalThis.__stockpulseProducts.push({
      id: 'prod-3',
      ...productPayload,
      stockLevel: 25,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const response = await request(app)
      .patch('/api/products/prod-3/stock')
      .set('Authorization', `Bearer ${token}`)
      .send({ adjustment: 5, reason: 'restock' })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.stockLevel).toBe(30);
  });

  it('simulates a sale order with authentication', async () => {
    const token = await registerAndLogin('sales@test.com', 'Password123!');

    globalThis.__stockpulseProducts.push({
      id: 'prod-4',
      ...productPayload,
      stockLevel: 25,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const response = await request(app)
      .post('/api/products/prod-4/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 4 })
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(response.body.data.stockLevel).toBe(21);
  });

  it('rejects invalid product ids', async () => {
    const response = await request(app)
      .get('/api/products/not-a-valid-id')
      .expect(404);

    expect(response.body.success).toBe(false);
  });

  it('rejects invalid quantities with authentication', async () => {
    const token = await registerAndLogin('invalid-qty@test.com', 'Password123!');

    globalThis.__stockpulseProducts.push({
      id: 'prod-5',
      ...productPayload,
      stockLevel: 25,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const response = await request(app)
      .post('/api/products/prod-5/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 0 })
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it('rejects insufficient stock with authentication', async () => {
    const token = await registerAndLogin('insufficient@test.com', 'Password123!');

    globalThis.__stockpulseProducts.push({
      id: 'prod-6',
      ...productPayload,
      stockLevel: 5,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const response = await request(app)
      .post('/api/products/prod-6/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 999 })
      .expect(400);

    expect(response.body.success).toBe(false);
  });
});
