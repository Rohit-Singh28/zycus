const express = require('express');
const { updatePricingSuggestion, updateReorderSuggestion } = require('../controllers/approvalController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.patch('/pricing-suggestions/:id', authenticate, updatePricingSuggestion);
router.patch('/reorder-suggestions/:id', authenticate, updateReorderSuggestion);

module.exports = router;
