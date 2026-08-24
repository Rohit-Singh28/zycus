const { LiteLLMProvider } = require('./LiteLLMProvider');

class Qwen extends LiteLLMProvider {
  constructor(config = {}) {
    super({
      ...config,
      model: config.model || process.env.LITELLM_MODEL || 'qwen-cursor',
    });
  }
}

module.exports = {
  Qwen,
};
