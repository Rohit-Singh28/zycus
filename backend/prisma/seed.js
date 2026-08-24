const { PrismaClient, ProductStatus, SuggestionStatus, TriggerReason, InventoryTransactionType, PricingDirection } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  await prisma.inventoryTransaction.deleteMany();
  await prisma.pricingSuggestion.deleteMany();
  await prisma.reorderSuggestion.deleteMany();
  await prisma.inventorySnapshot.deleteMany();
  await prisma.product.deleteMany();
  await prisma.user.deleteMany();

  const inventorySeed = [
    {
      sku: 'APX-1001',
      name: 'Apex Smartwatch',
      category: 'Electronics',
      currentPrice: 299.99,
      stockLevel: 12,
      reorderThreshold: 20,
      demandVelocity: 1.8,
      status: ProductStatus.LOW_STOCK,
      costPrice: 190.0,
      supplierId: 'SUP-EL-101',
      marginFloor: 0.28,
      snapshots: [
        { stockLevel: 12, demandVelocity: 1.8 },
        { stockLevel: 15, demandVelocity: 1.7 },
      ],
      transactions: [
        { type: InventoryTransactionType.SALE, quantity: -7, unitPrice: 299.99, note: 'Daily sales' },
        { type: InventoryTransactionType.RESTOCK, quantity: 10, unitPrice: 190.0, note: 'Safety stock replenishment' },
      ],
      pricingSuggestion: {
        currentPrice: 299.99,
        recommendedPrice: 329.99,
        direction: PricingDirection.INCREASE,
        confidence: 0.82,
        reasoning: 'Demand remains healthy while inventory is below the reorder threshold.',
        status: SuggestionStatus.PENDING,
        triggerReason: TriggerReason.INVENTORY_LOW,
      },
      reorderSuggestion: {
        currentStock: 12,
        recommendedQuantity: 35,
        leadTimeDays: 14,
        confidence: 0.91,
        reasoning: 'Inventory is below the reorder threshold and lead time is moderate.',
        status: SuggestionStatus.PENDING,
        triggerReason: TriggerReason.INVENTORY_LOW,
      },
    },
    {
      sku: 'SUM-2002',
      name: 'Summit Trail Backpack',
      category: 'Outdoor',
      currentPrice: 129.99,
      stockLevel: 44,
      reorderThreshold: 18,
      demandVelocity: 2.4,
      status: ProductStatus.ACTIVE,
      costPrice: 74.0,
      supplierId: 'SUP-OUT-204',
      marginFloor: 0.34,
      snapshots: [
        { stockLevel: 44, demandVelocity: 2.4 },
        { stockLevel: 41, demandVelocity: 2.1 },
      ],
      transactions: [
        { type: InventoryTransactionType.SALE, quantity: -9, unitPrice: 129.99, note: 'Seasonal outdoor sales' },
      ],
      pricingSuggestion: {
        currentPrice: 129.99,
        recommendedPrice: 119.99,
        direction: PricingDirection.DECREASE,
        confidence: 0.64,
        reasoning: 'Stock is healthy but price elasticity is starting to soften.',
        status: SuggestionStatus.REJECTED,
        triggerReason: TriggerReason.INITIAL,
      },
      reorderSuggestion: {
        currentStock: 44,
        recommendedQuantity: 12,
        leadTimeDays: 10,
        confidence: 0.52,
        reasoning: 'Inventory remains healthy; no immediate reorder required.',
        status: SuggestionStatus.REJECTED,
        triggerReason: TriggerReason.INITIAL,
      },
    },
    {
      sku: 'HOR-3003',
      name: 'Horizon Wireless Earbuds',
      category: 'Electronics',
      currentPrice: 179.99,
      stockLevel: 34,
      reorderThreshold: 16,
      demandVelocity: 2.7,
      status: ProductStatus.ACTIVE,
      costPrice: 102.0,
      supplierId: 'SUP-EL-107',
      marginFloor: 0.3,
      snapshots: [
        { stockLevel: 34, demandVelocity: 2.7 },
        { stockLevel: 29, demandVelocity: 2.6 },
      ],
      transactions: [
        { type: InventoryTransactionType.SALE, quantity: -12, unitPrice: 179.99, note: 'Wireless accessory demand' },
      ],
      pricingSuggestion: {
        currentPrice: 179.99,
        recommendedPrice: 169.99,
        direction: PricingDirection.DECREASE,
        confidence: 0.69,
        reasoning: 'Competitive market pricing is pulling demand forward.',
        status: SuggestionStatus.ACCEPTED,
        triggerReason: TriggerReason.DEMAND_SPIKE,
      },
      reorderSuggestion: {
        currentStock: 34,
        recommendedQuantity: 8,
        leadTimeDays: 9,
        confidence: 0.48,
        reasoning: 'Inventory is healthy and additional stock is not urgent.',
        status: SuggestionStatus.REJECTED,
        triggerReason: TriggerReason.INITIAL,
      },
    },
    {
      sku: 'NOR-4004',
      name: 'Northwind Running Tee',
      category: 'Apparel',
      currentPrice: 39.99,
      stockLevel: 30,
      reorderThreshold: 22,
      demandVelocity: 4.6,
      status: ProductStatus.ACTIVE,
      costPrice: 14.0,
      supplierId: 'SUP-APP-301',
      marginFloor: 0.45,
      snapshots: [
        { stockLevel: 30, demandVelocity: 4.6 },
        { stockLevel: 27, demandVelocity: 4.2 },
      ],
      transactions: [
        { type: InventoryTransactionType.SALE, quantity: -18, unitPrice: 39.99, note: 'Spring training campaign' },
      ],
      pricingSuggestion: {
        currentPrice: 39.99,
        recommendedPrice: 44.99,
        direction: PricingDirection.INCREASE,
        confidence: 0.88,
        reasoning: 'Demand velocity is 3x the category average, supporting a price lift.',
        status: SuggestionStatus.PENDING,
        triggerReason: TriggerReason.DEMAND_SPIKE,
      },
      reorderSuggestion: {
        currentStock: 30,
        recommendedQuantity: 20,
        leadTimeDays: 7,
        confidence: 0.56,
        reasoning: 'Demand remains elevated; replenishment should be considered next cycle.',
        status: SuggestionStatus.PENDING,
        triggerReason: TriggerReason.DEMAND_SPIKE,
      },
    },
    {
      sku: 'VER-5005',
      name: 'Verdant Ceramic Mug',
      category: 'Home',
      currentPrice: 24.99,
      stockLevel: 18,
      reorderThreshold: 15,
      demandVelocity: 1.1,
      status: ProductStatus.ACTIVE,
      costPrice: 11.5,
      supplierId: 'SUP-HOM-410',
      marginFloor: 0.38,
      snapshots: [
        { stockLevel: 18, demandVelocity: 1.1 },
        { stockLevel: 16, demandVelocity: 1.2 },
      ],
      transactions: [
        { type: InventoryTransactionType.SALE, quantity: -8, unitPrice: 24.99, note: 'Gift set demand' },
      ],
      pricingSuggestion: {
        currentPrice: 24.99,
        recommendedPrice: 26.99,
        direction: PricingDirection.INCREASE,
        confidence: 0.58,
        reasoning: 'Margin floor is healthy and demand remains stable.',
        status: SuggestionStatus.ACCEPTED,
        triggerReason: TriggerReason.INITIAL,
      },
      reorderSuggestion: {
        currentStock: 18,
        recommendedQuantity: 12,
        leadTimeDays: 11,
        confidence: 0.43,
        reasoning: 'Stock is stable, so no immediate reorder is needed.',
        status: SuggestionStatus.REJECTED,
        triggerReason: TriggerReason.INITIAL,
      },
    },
    {
      sku: 'ZEN-6006',
      name: 'Zen Balance Bottle',
      category: 'Wellness',
      currentPrice: 29.99,
      stockLevel: 9,
      reorderThreshold: 18,
      demandVelocity: 2.2,
      status: ProductStatus.LOW_STOCK,
      costPrice: 13.0,
      supplierId: 'SUP-WEL-505',
      marginFloor: 0.4,
      snapshots: [
        { stockLevel: 9, demandVelocity: 2.2 },
        { stockLevel: 11, demandVelocity: 2.1 },
      ],
      transactions: [
        { type: InventoryTransactionType.SALE, quantity: -15, unitPrice: 29.99, note: 'Wellness bundle sales' },
        { type: InventoryTransactionType.RESTOCK, quantity: 8, unitPrice: 13.0, note: 'Backorder fill' },
      ],
      pricingSuggestion: {
        currentPrice: 29.99,
        recommendedPrice: 31.99,
        direction: PricingDirection.INCREASE,
        confidence: 0.77,
        reasoning: 'Inventory is low and the product is trending strongly.',
        status: SuggestionStatus.PENDING,
        triggerReason: TriggerReason.INVENTORY_LOW,
      },
      reorderSuggestion: {
        currentStock: 9,
        recommendedQuantity: 28,
        leadTimeDays: 12,
        confidence: 0.93,
        reasoning: 'Inventory is below threshold and the replenishment window is short.',
        status: SuggestionStatus.PENDING,
        triggerReason: TriggerReason.INVENTORY_LOW,
      },
    },
    {
      sku: 'CRE-7007',
      name: 'Crest Executive Notebook',
      category: 'Office',
      currentPrice: 18.99,
      stockLevel: 48,
      reorderThreshold: 20,
      demandVelocity: 1.4,
      status: ProductStatus.ACTIVE,
      costPrice: 8.5,
      supplierId: 'SUP-OFF-610',
      marginFloor: 0.35,
      snapshots: [
        { stockLevel: 48, demandVelocity: 1.4 },
        { stockLevel: 46, demandVelocity: 1.3 },
      ],
      transactions: [
        { type: InventoryTransactionType.SALE, quantity: -10, unitPrice: 18.99, note: 'Back-to-school replenishment' },
      ],
      pricingSuggestion: {
        currentPrice: 18.99,
        recommendedPrice: 17.99,
        direction: PricingDirection.DECREASE,
        confidence: 0.51,
        reasoning: 'Stock is high and the category is price-sensitive.',
        status: SuggestionStatus.REJECTED,
        triggerReason: TriggerReason.INITIAL,
      },
      reorderSuggestion: {
        currentStock: 48,
        recommendedQuantity: 6,
        leadTimeDays: 6,
        confidence: 0.37,
        reasoning: 'Inventory coverage is healthy; no reorder needed.',
        status: SuggestionStatus.REJECTED,
        triggerReason: TriggerReason.INITIAL,
      },
    },
    {
      sku: 'SUM-8008',
      name: 'Summit Pro Lamp',
      category: 'Home',
      currentPrice: 89.99,
      stockLevel: 7,
      reorderThreshold: 12,
      demandVelocity: 1.9,
      status: ProductStatus.LOW_STOCK,
      costPrice: 46.0,
      supplierId: 'SUP-HOM-415',
      marginFloor: 0.32,
      snapshots: [
        { stockLevel: 7, demandVelocity: 1.9 },
        { stockLevel: 9, demandVelocity: 1.7 },
      ],
      transactions: [
        { type: InventoryTransactionType.SALE, quantity: -11, unitPrice: 89.99, note: 'Home office upgrade wave' },
        { type: InventoryTransactionType.REORDER_ACCEPTED, quantity: 15, unitPrice: 46.0, note: 'Approved reorder' },
      ],
      pricingSuggestion: {
        currentPrice: 89.99,
        recommendedPrice: 94.99,
        direction: PricingDirection.INCREASE,
        confidence: 0.73,
        reasoning: 'Low stock and stable demand support a moderate price increase.',
        status: SuggestionStatus.ACCEPTED,
        triggerReason: TriggerReason.INVENTORY_LOW,
      },
      reorderSuggestion: {
        currentStock: 7,
        recommendedQuantity: 24,
        leadTimeDays: 15,
        confidence: 0.9,
        reasoning: 'Inventory is under target and the product has a longer replenishment window.',
        status: SuggestionStatus.ACCEPTED,
        triggerReason: TriggerReason.INVENTORY_LOW,
      },
    },
  ];

  for (const productData of inventorySeed) {
    const product = await prisma.product.create({
      data: {
        sku: productData.sku,
        name: productData.name,
        category: productData.category,
        currentPrice: productData.currentPrice,
        stockLevel: productData.stockLevel,
        reorderThreshold: productData.reorderThreshold,
        demandVelocity: productData.demandVelocity,
        status: productData.status,
        costPrice: productData.costPrice,
        supplierId: productData.supplierId,
        marginFloor: productData.marginFloor,
      },
    });

    await prisma.inventorySnapshot.createMany({
      data: productData.snapshots.map((snapshot) => ({
        productId: product.id,
        stockLevel: snapshot.stockLevel,
        demandVelocity: snapshot.demandVelocity,
      })),
    });

    await prisma.inventoryTransaction.createMany({
      data: productData.transactions.map((transaction) => ({
        productId: product.id,
        type: transaction.type,
        quantity: transaction.quantity,
        unitPrice: transaction.unitPrice,
        note: transaction.note,
      })),
    });

    if (productData.pricingSuggestion) {
      await prisma.pricingSuggestion.create({
        data: {
          productId: product.id,
          currentPrice: productData.pricingSuggestion.currentPrice,
          recommendedPrice: productData.pricingSuggestion.recommendedPrice,
          direction: productData.pricingSuggestion.direction,
          confidence: productData.pricingSuggestion.confidence,
          reasoning: productData.pricingSuggestion.reasoning,
          status: productData.pricingSuggestion.status,
          triggerReason: productData.pricingSuggestion.triggerReason,
        },
      });
    }

    if (productData.reorderSuggestion) {
      await prisma.reorderSuggestion.create({
        data: {
          productId: product.id,
          currentStock: productData.reorderSuggestion.currentStock,
          recommendedQuantity: productData.reorderSuggestion.recommendedQuantity,
          leadTimeDays: productData.reorderSuggestion.leadTimeDays,
          confidence: productData.reorderSuggestion.confidence,
          reasoning: productData.reorderSuggestion.reasoning,
          status: productData.reorderSuggestion.status,
          triggerReason: productData.reorderSuggestion.triggerReason,
        },
      });
    }
  }

  await prisma.user.createMany({
    data: [
      {
        email: 'merchandiser@stockpulse.io',
        passwordHash: 'demo-hash-merch',
        role: 'MERCHANDISER',
      },
      {
        email: 'admin@stockpulse.io',
        passwordHash: 'demo-hash-admin',
        role: 'ADMIN',
      },
    ],
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
