const { z } = require('zod');

const productSchema = z.object({
  sku: z.string().trim().min(3, 'SKU is required').max(64),
  name: z.string().trim().min(2, 'Name is required').max(200),
  category: z.string().trim().min(2, 'Category is required').max(100),
  currentPrice: z.number().positive('Price must be greater than zero'),
  stockLevel: z.number().int('Stock level must be an integer').nonnegative('Stock cannot be negative'),
  reorderThreshold: z.number().int('Reorder threshold must be an integer').nonnegative('Reorder threshold cannot be negative'),
  demandVelocity: z.number().nonnegative('Demand velocity cannot be negative').max(1000, 'Demand velocity is too high'),
  costPrice: z.number().positive('Cost price must be greater than zero').optional(),
  supplierId: z.string().trim().max(100).optional(),
  marginFloor: z.number().min(0, 'Margin floor cannot be negative').max(1, 'Margin floor must be <= 1').optional(),
});

const productIdSchema = z.string().trim().min(1, 'Product ID is required');

const stockUpdateSchema = z.object({
  adjustment: z.number().finite('Adjustment must be numeric').refine((value) => Number.isFinite(value), { message: 'Adjustment must be a valid number' }),
  reason: z.string().trim().max(200).optional(),
  delta: z.number().finite().optional(),
});

const orderSchema = z.object({
  quantity: z.number().int('Quantity must be an integer').positive('Quantity must be greater than zero'),
  unitPrice: z.number().positive('Unit price must be greater than zero').optional(),
});

const querySchema = z.object({
  status: z.enum(['HEALTHY', 'LOW_STOCK', 'DEMAND_SPIKE', 'CRITICAL']).optional(),
  category: z.string().trim().optional(),
});

module.exports = {
  productSchema,
  productIdSchema,
  stockUpdateSchema,
  orderSchema,
  querySchema,
};
