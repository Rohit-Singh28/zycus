const express = require('express');
const { suggestPricing, suggestReorder } = require('../controllers/aiController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.post('/pricing', authenticate, suggestPricing);
router.post('/reorder', authenticate, suggestReorder);

module.exports = router;
