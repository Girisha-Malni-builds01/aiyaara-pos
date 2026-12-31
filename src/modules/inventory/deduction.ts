import type { Prisma } from "@/generated/prisma/client";

/**
 * Deducts ingredient stock based on each ordered item's recipe.
 * Guarded by `Order.inventoryDeducted` to prevent duplicate deductions.
 */
export async function deductInventoryForOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  organisationId: string,
  locationId: string,
  userId: string
): Promise<number> {
  const order = await tx.order.findFirst({
    where: { id: orderId, organisationId, locationId },
    include: { items: true },
  });

  if (!order || order.inventoryDeducted) {
    return 0;
  }

  const recipes = await tx.recipe.findMany({
    where: {
      organisationId,
      locationId,
      menuItemId: { in: order.items.map((i) => i.menuItemId) },
    },
    include: { ingredients: true },
  });

  const recipeByItem = new Map(recipes.map((r) => [r.menuItemId, r]));
  let movementCount = 0;

  for (const item of order.items) {
    const recipe = recipeByItem.get(item.menuItemId);
    if (!recipe) continue;
    const scale = item.quantity / Math.max(1, recipe.yieldServings);

    for (const ri of recipe.ingredients) {
      const qty = Number((ri.quantity * scale).toFixed(3));
      if (qty <= 0) continue;

      const ing = await tx.ingredient.findUnique({ where: { id: ri.ingredientId } });
      if (!ing) continue;

      await tx.ingredient.update({
        where: { id: ing.id },
        data: {
          currentStock: Math.max(0, Number((ing.currentStock - qty).toFixed(2))),
        },
      });

      await tx.inventoryMovement.create({
        data: {
          organisationId,
          locationId,
          ingredientId: ing.id,
          userId,
          type: "USAGE",
          quantity: -qty,
          reason: `Recipe deduction for order ${order.orderNumber} (${item.quantity}× ${item.name})`,
        },
      });
      movementCount += 1;
    }
  }

  await tx.order.update({
    where: { id: order.id },
    data: { inventoryDeducted: true },
  });

  return movementCount;
}
