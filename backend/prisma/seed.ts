import { PrismaClient, ProductStatus, Direction, SuggestionStatus, TriggerReason, InventoryTransactionType, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  await prisma.inventoryTransaction.deleteMany();
  await prisma.pricingSuggestion.deleteMany();
  await prisma.reorderSuggestion.deleteMany();
  await prisma.inventorySnapshot.deleteMany();
  await prisma.product.deleteMany();
  await prisma.user.deleteMany();

  const categoryAvgDemand = {
    Electronics: 2.35,
    Outdoor: 1.9,
    Apparel: 1.7,
    Home: 1.4,
    Wellness: 1.5,
    Office: 1.2,
  };

  const seedProducts = [
    {
      sku: 'APX-1001',
      name: 'Apex Smartwatch',
      category: 'Electronics',
      currentPrice: 299.99,
      stockLevel: 12,
      reorderThreshold: 20,
      demandVelocity: 2.8,
      status: ProductStatus.LOW_STOCK,
      costPrice: 190.0,
      supplierId: 'SUP-EL-101',
      marginFloor: 0.28,
      snapshots: [
        { stockLevel: 12, demandVelocity: 2.8 },
        { stockLevel: 15, demandVelocity: 2.6 },
      ],
      transactions: [
        { quantity: -7, type: InventoryTransactionType.SALE },
        { quantity: 10, type: InventoryTransactionType.RESTOCK },
      ],
      pricing: {
        currentPrice: 299.99,
        recommendedPrice: 329.99,
        direction: Direction.INCREASE,
        confidence: 0.82,
        reasoning: 'Inventory is below threshold while demand remains healthy.',
        status: SuggestionStatus.PENDING,
        triggerReason: TriggerReason.INVENTORY_LOW,
      },
      reorder: {
        currentStock: 12,
        recommendedQuantity: 35,
        leadTimeDays: 14,
        confidence: 0.91,
        reasoning: 'Inventory below reorder threshold and replenishment is needed.',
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
      transactions: [{ quantity: -9, type: InventoryTransactionType.SALE }],
      pricing: {
        currentPrice: 129.99,
        recommendedPrice: 119.99,
        direction: Direction.DECREASE,
        confidence: 0.64,
        reasoning: 'Competitive pricing is softening demand.',
        status: SuggestionStatus.REJECTED,
        triggerReason: TriggerReason.INITIAL,
      },
      reorder: {
        currentStock: 44,
        recommendedQuantity: 12,
        leadTimeDays: 10,
        confidence: 0.52,
        reasoning: 'Stock is healthy, so no reorder is required.',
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
      transactions: [{ quantity: -12, type: InventoryTransactionType.SALE }],
      pricing: {
        currentPrice: 179.99,
        recommendedPrice: 169.99,
        direction: Direction.DECREASE,
        confidence: 0.69,
        reasoning: 'Market competition is reducing price elasticity.',
        status: SuggestionStatus.ACCEPTED,
        triggerReason: TriggerReason.DEMAND_SPIKE,
      },
      reorder: {
        currentStock: 34,
        recommendedQuantity: 8,
        leadTimeDays: 9,
        confidence: 0.48,
        reasoning: 'Inventory is sufficient for the current cycle.',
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
      transactions: [{ quantity: -18, type: InventoryTransactionType.SALE }],
      pricing: {
        currentPrice: 39.99,
        recommendedPrice: 44.99,
        direction: Direction.INCREASE,
        confidence: 0.88,
        reasoning: 'Demand velocity exceeds the category average by more than 3x.',
        status: SuggestionStatus.PENDING,
        triggerReason: TriggerReason.DEMAND_SPIKE,
      },
      reorder: {
        currentStock: 30,
        recommendedQuantity: 20,
        leadTimeDays: 7,
        confidence: 0.56,
        reasoning: 'Demand remains elevated and replenishment is recommended.',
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
      transactions: [{ quantity: -8, type: InventoryTransactionType.SALE }],
      pricing: {
        currentPrice: 24.99,
        recommendedPrice: 26.99,
        direction: Direction.INCREASE,
        confidence: 0.58,
        reasoning: 'Healthy margins and stable demand support a small increase.',
        status: SuggestionStatus.ACCEPTED,
        triggerReason: TriggerReason.INITIAL,
      },
      reorder: {
        currentStock: 18,
        recommendedQuantity: 12,
        leadTimeDays: 11,
        confidence: 0.43,
        reasoning: 'Stock is stable and no reorder is needed.',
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
        { quantity: -15, type: InventoryTransactionType.SALE },
        { quantity: 8, type: InventoryTransactionType.RESTOCK },
      ],
      pricing: {
        currentPrice: 29.99,
        recommendedPrice: 31.99,
        direction: Direction.INCREASE,
        confidence: 0.77,
        reasoning: 'Low stock and sustained demand support a moderate increase.',
        status: SuggestionStatus.PENDING,
        triggerReason: TriggerReason.INVENTORY_LOW,
      },
      reorder: {
        currentStock: 9,
        recommendedQuantity: 28,
        leadTimeDays: 12,
        confidence: 0.93,
        reasoning: 'Stock is below threshold and replenishment is urgent.',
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
      transactions: [{ quantity: -10, type: InventoryTransactionType.SALE }],
      pricing: {
        currentPrice: 18.99,
        recommendedPrice: 17.99,
        direction: Direction.DECREASE,
        confidence: 0.51,
        reasoning: 'High stock and price-sensitive demand suggest discounting.',
        status: SuggestionStatus.REJECTED,
        triggerReason: TriggerReason.INITIAL,
      },
      reorder: {
        currentStock: 48,
        recommendedQuantity: 6,
        leadTimeDays: 6,
        confidence: 0.37,
        reasoning: 'Coverage is strong and there is no need for reorder.',
        status: SuggestionStatus.REJECTED,
        triggerReason: TriggerReason.INITIAL,
      },
    },
    {
      sku: 'LUM-8008',
      name: 'Luma Desk Lamp',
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
        { quantity: -11, type: InventoryTransactionType.SALE },
        { quantity: 15, type: InventoryTransactionType.REORDER_ACCEPTED },
      ],
      pricing: {
        currentPrice: 89.99,
        recommendedPrice: 94.99,
        direction: Direction.INCREASE,
        confidence: 0.73,
        reasoning: 'Low stock and sustained demand support a small lift.',
        status: SuggestionStatus.ACCEPTED,
        triggerReason: TriggerReason.INVENTORY_LOW,
      },
      reorder: {
        currentStock: 7,
        recommendedQuantity: 24,
        leadTimeDays: 15,
        confidence: 0.9,
        reasoning: 'Low stock and longer lead time need immediate restocking.',
        status: SuggestionStatus.ACCEPTED,
        triggerReason: TriggerReason.INVENTORY_LOW,
      },
    },
    {
      sku: 'VIV-9009',
      name: 'Vivid Yoga Mat',
      category: 'Wellness',
      currentPrice: 54.99,
      stockLevel: 26,
      reorderThreshold: 16,
      demandVelocity: 1.6,
      status: ProductStatus.ACTIVE,
      costPrice: 22.0,
      supplierId: 'SUP-WEL-509',
      marginFloor: 0.4,
      snapshots: [
        { stockLevel: 26, demandVelocity: 1.6 },
        { stockLevel: 24, demandVelocity: 1.5 },
      ],
      transactions: [{ quantity: -8, type: InventoryTransactionType.SALE }],
      pricing: {
        currentPrice: 54.99,
        recommendedPrice: 59.99,
        direction: Direction.INCREASE,
        confidence: 0.62,
        reasoning: 'Healthy demand with stable lead time supports a moderate raise.',
        status: SuggestionStatus.PENDING,
        triggerReason: TriggerReason.INITIAL,
      },
      reorder: {
        currentStock: 26,
        recommendedQuantity: 10,
        leadTimeDays: 8,
        confidence: 0.44,
        reasoning: 'Stock is adequate, so replenishment can be delayed.',
        status: SuggestionStatus.REJECTED,
        triggerReason: TriggerReason.INITIAL,
      },
    },
  ];

  const createdProducts = await Promise.all(
    seedProducts.map(async (productData) => {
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
          quantity: transaction.quantity,
          type: transaction.type,
        })),
      });

      await prisma.pricingSuggestion.create({
        data: {
          productId: product.id,
          currentPrice: productData.pricing.currentPrice,
          recommendedPrice: productData.pricing.recommendedPrice,
          direction: productData.pricing.direction,
          confidence: productData.pricing.confidence,
          reasoning: productData.pricing.reasoning,
          status: productData.pricing.status,
          triggerReason: productData.pricing.triggerReason,
        },
      });

      await prisma.reorderSuggestion.create({
        data: {
          productId: product.id,
          currentStock: productData.reorder.currentStock,
          recommendedQuantity: productData.reorder.recommendedQuantity,
          leadTimeDays: productData.reorder.leadTimeDays,
          confidence: productData.reorder.confidence,
          reasoning: productData.reorder.reasoning,
          status: productData.reorder.status,
          triggerReason: productData.reorder.triggerReason,
        },
      });

      return product;
    }),
  );

  const categoryDemandAverage = createdProducts.reduce((total, product) => {
    const category = product.category;
    const relevant = seedProducts.find((seed) => seed.sku === product.sku);
    if (!relevant) return total;
    const base = categoryAvgDemand[category as keyof typeof categoryAvgDemand] ?? 1.5;
    return total + (relevant.demandVelocity / base);
  }, 0) / createdProducts.length;

  console.log(`Seeded ${createdProducts.length} products.`);
  console.log(`Average relative demand score: ${categoryDemandAverage.toFixed(2)}`);

  const demoPasswordHash = await bcrypt.hash('Password123!', 10);

  await prisma.user.createMany({
    data: [
      {
        email: 'merchandiser@stockpulse.local',
        passwordHash: demoPasswordHash,
        role: UserRole.MERCHANDISER,
      },
      {
        email: 'admin@stockpulse.local',
        passwordHash: demoPasswordHash,
        role: UserRole.ADMIN,
      },
    ],
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error('Seed failed:', error);
    await prisma.$disconnect();
    process.exit(1);
  });
