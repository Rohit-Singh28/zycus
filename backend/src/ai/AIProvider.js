class AIProvider {
  async generateRecommendation() {
    throw new Error('AIProvider.generateRecommendation must be implemented by a concrete provider.');
  }
}

module.exports = {
  AIProvider,
};
