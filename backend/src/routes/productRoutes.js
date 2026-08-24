const express = require('express');
const { createProduct, listProducts, getProductById, updateProductStock, createOrder } = require('../controllers/productController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.post('/', createProduct);
router.get('/', listProducts);
router.get('/:id/suggest-pricing', authenticate, async (req, res, next) => {
  try {
    const product = await require('../services/productService').getProductById(req.params.id);
    const { RuleBasedCommerceAdvisor } = require('../ai/RuleBasedCommerceAdvisor');
    const advisory = new RuleBasedCommerceAdvisor();
    const triggerReason = product.stockLevel <= product.reorderThreshold ? 'INVENTORY_LOW' : 'DEMAND_SPIKE';
    const result = advisory.recommendPricing(product, triggerReason);
    res.json({ success: true, data: { ...result, source: 'FALLBACK', productId: product.id } });
  } catch (error) {
    next(error);
  }
});
router.get('/:id/suggest-reorder', authenticate, async (req, res, next) => {
  try {
    const product = await require('../services/productService').getProductById(req.params.id);
    const { RuleBasedCommerceAdvisor } = require('../ai/RuleBasedCommerceAdvisor');
    const advisory = new RuleBasedCommerceAdvisor();
    const triggerReason = product.stockLevel <= product.reorderThreshold ? 'INVENTORY_LOW' : 'DEMAND_SPIKE';
    const result = advisory.recommendReorder(product, triggerReason);
    res.json({ success: true, data: { ...result, source: 'FALLBACK', productId: product.id } });
  } catch (error) {
    next(error);
  }
});
router.get('/:id', getProductById);
router.patch('/:id/stock', authenticate, updateProductStock);
router.post('/:id/orders', authenticate, createOrder);

module.exports = router;
