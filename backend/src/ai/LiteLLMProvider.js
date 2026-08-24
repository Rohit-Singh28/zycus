const { AIProvider } = require('./AIProvider');

class LiteLLMProvider extends AIProvider {
  constructor(config = {}) {
    super();
    this.baseUrl = (config.baseUrl || process.env.LITELLM_BASE_URL || '').replace(/\/$/, '');
    this.apiKey = config.apiKey || process.env.LITELLM_API_KEY || '';
    this.model = config.model || process.env.LITELLM_MODEL || 'qwen-cursor';
    this.product = config.product || process.env.LITELLM_PRODUCT || 'PC1';
    this.timeoutMs = config.timeoutMs || 5000;
  }

  buildMessages(product, triggerReason, recommendationType, requestId) {
    const productSummary = [
      `product name: ${product.name}`,
      `category: ${product.category}`,
      `current price: ${product.currentPrice}`,
      `stock level: ${product.stockLevel}`,
      `reorder threshold: ${product.reorderThreshold}`,
      `demand velocity: ${product.demandVelocity}`,
      `category average velocity: ${product.categoryAverageVelocity ?? 'not provided'}`,
      `trigger reason: ${triggerReason}`,
      `analysis request: ${requestId || 'new analysis'}`,
    ].join('\n');

    const prompt = recommendationType === 'pricing'
      ? `You are a commerce pricing advisor. Return valid JSON only.\n\nProduct:\n${productSummary}\n\nRecommend a pricing action based on the trigger reason. Use this JSON shape:\n{\n  "recommendedPrice": number,\n  "direction": "INCREASE" | "DECREASE" | "HOLD",\n  "confidence": number,\n  "reasoning": "string"\n}\nThe price must be reasonable and confidence must be between 0 and 1.`
      : `You are a commerce reorder advisor. Return valid JSON only.\n\nProduct:\n${productSummary}\n\nRecommend a reorder quantity based on the trigger reason. Use this JSON shape:\n{\n  "recommendedQuantity": integer,\n  "confidence": number,\n  "reasoning": "string"\n}\nThe quantity must be an integer >= 1 and confidence must be between 0 and 1.`;

    return [
      {
        role: 'system',
        content: 'You are a precise inventory and pricing assistant. Return only valid JSON in the requested schema. Give a fresh analysis for every request, using the current product signals rather than repeating a previous answer.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ];
  }

  async generateRecommendation({ product, triggerReason, recommendationType, requestId }) {
    if (!this.baseUrl || !this.apiKey) {
      throw new Error('LiteLLM configuration is missing. Set LITELLM_BASE_URL and LITELLM_API_KEY.');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          product: this.product,
        },
        body: JSON.stringify({
          model: this.model,
          messages: this.buildMessages(product, triggerReason, recommendationType, requestId),
          temperature: 0.7,
        }),
      });

      const text = await response.text();

      if (!response.ok) {
        const message = text ? `${response.status} ${response.statusText} - ${text}` : `${response.status} ${response.statusText}`;
        throw new Error(`LiteLLM request failed: ${message}`);
      }

      let payload;
      try {
        payload = JSON.parse(text);
      } catch {
        throw new Error('Malformed JSON from LiteLLM response.');
      }

      const content = payload?.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error('LiteLLM response is missing a content payload.');
      }

      let json;
      try {
        json = typeof content === 'string' ? JSON.parse(content) : content;
      } catch {
        throw new Error('Malformed JSON in model output.');
      }

      return json;
    } catch (error) {
      if (error?.name === 'AbortError') {
        throw new Error('LiteLLM request timed out.');
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}

module.exports = {
  LiteLLMProvider,
};
