/**
 * @typedef {Object} ApiResponse
 * @property {boolean} success
 * @property {any} data
 * @property {{}} [meta]
 * @property {{code:string, message:string, details?: any}} [error]
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

function buildUrl(path) {
  return `${API_URL}${path}`;
}

async function request(path, { method = 'GET', body, token, headers = {} } = {}) {
  const isJsonBody = body !== undefined && !(body instanceof FormData);
  const response = await fetch(buildUrl(path), {
    method,
    headers: {
      ...(isJsonBody ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: isJsonBody ? JSON.stringify(body) : body,
    cache: 'no-store',
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const error = payload?.error || { code: 'REQUEST_FAILED', message: 'Request failed' };
    throw new Error(error.message || 'Request failed');
  }

  return payload;
}

export async function registerUser({ email, password, role = 'MERCHANDISER' }) {
  return request('/api/auth/register', {
    method: 'POST',
    body: { email, password, role },
  });
}

export async function loginUser({ email, password }) {
  return request('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export async function fetchCurrentUser(token) {
  return request('/api/auth/me', { token });
}

export async function logoutUser(token) {
  return request('/api/auth/logout', {
    method: 'POST',
    token,
  });
}

export async function listProducts(token) {
  return request('/api/products', { token });
}

export async function getProductById(productId, token) {
  return request(`/api/products/${productId}`, { token });
}

export async function createProduct(payload, token) {
  return request('/api/products', {
    method: 'POST',
    token,
    body: payload,
  });
}

export async function updateProduct(productId, payload, token) {
  return request(`/api/products/${productId}/stock`, {
    method: 'PATCH',
    token,
    body: {
      adjustment: Number(payload.adjustment ?? 0),
      reason: payload.reason || 'manual update',
    },
  });
}

export async function updateProductStock(productId, adjustment, reason, token) {
  return request(`/api/products/${productId}/stock`, {
    method: 'PATCH',
    token,
    body: { adjustment, reason },
  });
}

export async function simulateSale(productId, quantity, token) {
  return request(`/api/products/${productId}/orders`, {
    method: 'POST',
    token,
    body: { quantity },
  });
}

export async function getPricingSuggestion(productId, token) {
  return request(`/api/products/${productId}/suggest-pricing`, { token });
}

export async function getReorderSuggestion(productId, token) {
  return request(`/api/products/${productId}/suggest-reorder`, { token });
}

export async function generateAIPricing(product, triggerReason = 'INVENTORY_LOW', token, requestId = crypto.randomUUID()) {
  return request('/api/ai/pricing', {
    method: 'POST',
    token,
    body: { product, triggerReason, requestId },
  });
}

export async function generateAIReorder(product, triggerReason = 'INVENTORY_LOW', token, requestId = crypto.randomUUID()) {
  return request('/api/ai/reorder', {
    method: 'POST',
    token,
    body: { product, triggerReason, requestId },
  });
}

export async function acceptPricingSuggestion(id, token) {
  return request(`/api/pricing-suggestions/${id}`, {
    method: 'PATCH',
    token,
    body: { status: 'ACCEPTED' },
  });
}

export async function rejectPricingSuggestion(id, token) {
  return request(`/api/pricing-suggestions/${id}`, {
    method: 'PATCH',
    token,
    body: { status: 'REJECTED' },
  });
}

export async function acceptReorderSuggestion(id, token) {
  return request(`/api/reorder-suggestions/${id}`, {
    method: 'PATCH',
    token,
    body: { status: 'ACCEPTED' },
  });
}

export async function rejectReorderSuggestion(id, token) {
  return request(`/api/reorder-suggestions/${id}`, {
    method: 'PATCH',
    token,
    body: { status: 'REJECTED' },
  });
}

export async function getStrategyConfig(token) {
  return request('/api/strategy/config', { token });
}

export async function updateStrategyConfig(payload, token) {
  return request('/api/strategy/config', {
    method: 'PUT',
    token,
    body: payload,
  });
}
