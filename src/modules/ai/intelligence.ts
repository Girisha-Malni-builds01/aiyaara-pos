import { prisma } from "@/lib/db/prisma";
import { formatGBP } from "@/lib/utils";
import type { SessionContext } from "@/modules/auth/auth";

export interface AiResponse {
  answer: string;
  source: string;
  provider: "deterministic-sql" | "llm";
}

/**
 * Deterministic SQL/Prisma intelligence engine with an LLM-ready interface.
 * Never fabricates figures; every number comes from tenant-scoped database queries.
 */
export async function answerRestaurantQuestion(
  ctx: SessionContext,
  prompt: string
): Promise<AiResponse> {
  const q = prompt.toLowerCase();
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 86400000);

  if (q.includes("today") && q.includes("sale")) {
    const todayOrders = await prisma.order.findMany({
      where: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        status: { not: "CANCELLED" },
        createdAt: { gte: startOfToday },
      },
    });
    const sum = todayOrders.reduce((s, o) => s + o.total, 0);
    return {
      answer: `Today's recorded sales at ${ctx.locationName} total ${formatGBP(
        sum
      )} across ${todayOrders.length} non-cancelled order(s).`,
      source: `Order table (${ctx.locationName}, createdAt >= ${startOfToday.toISOString().slice(0, 10)})`,
      provider: "deterministic-sql",
    };
  }

  if (q.includes("last week") || q.includes("compar")) {
    const [thisWeek, lastWeek] = await Promise.all([
      prisma.order.findMany({
        where: {
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
          status: { not: "CANCELLED" },
          createdAt: { gte: sevenDaysAgo },
        },
      }),
      prisma.order.findMany({
        where: {
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
          status: { not: "CANCELLED" },
          createdAt: { gte: fourteenDaysAgo, lt: sevenDaysAgo },
        },
      }),
    ]);
    const thisSum = thisWeek.reduce((s, o) => s + o.total, 0);
    const lastSum = lastWeek.reduce((s, o) => s + o.total, 0);
    const diffPct =
      lastSum > 0 ? Math.round(((thisSum - lastSum) / lastSum) * 100) : null;

    return {
      answer: `Last 7 days sales at ${ctx.locationName}: ${formatGBP(
        thisSum
      )} (${thisWeek.length} orders) vs previous 7-day window: ${formatGBP(
        lastSum
      )} (${lastWeek.length} orders)${
        diffPct !== null ? ` (${diffPct >= 0 ? "+" : ""}${diffPct}% change)` : ""
      }.`,
      source: `Order table week-over-week aggregation for ${ctx.locationName}`,
      provider: "deterministic-sql",
    };
  }

  if (q.includes("best") && (q.includes("dish") || q.includes("sell"))) {
    const orderItems = await prisma.orderItem.findMany({
      where: {
        order: {
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
          status: { not: "CANCELLED" },
        },
      },
    });
    const counts = new Map<string, { qty: number; rev: number }>();
    for (const item of orderItems) {
      const prev = counts.get(item.name) ?? { qty: 0, rev: 0 };
      counts.set(item.name, {
        qty: prev.qty + item.quantity,
        rev: prev.rev + item.totalPrice,
      });
    }
    const top = [...counts.entries()]
      .sort((a, b) => b[1].qty - a[1].qty)
      .slice(0, 3);
    return {
      answer:
        top.length > 0
          ? `Top-selling dishes at ${ctx.locationName}: ${top
              .map(([name, s]) => `${name} (${s.qty} sold, ${formatGBP(s.rev)})`)
              .join("; ")}.`
          : `No order items recorded yet for ${ctx.locationName}.`,
      source: `OrderItem & Order tables (${ctx.locationName})`,
      provider: "deterministic-sql",
    };
  }

  if (q.includes("margin") || q.includes("profit")) {
    const items = await prisma.menuItem.findMany({
      where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
    });
    const top = [...items]
      .map((m) => ({
        name: m.name,
        marginPct: m.price > 0 ? Math.round(((m.price - m.costPrice) / m.price) * 100) : 0,
        profit: m.price - m.costPrice,
      }))
      .sort((a, b) => b.marginPct - a.marginPct)
      .slice(0, 3);
    return {
      answer: `Highest gross-margin dishes at ${ctx.locationName}: ${top
        .map((m) => `${m.name} (${m.marginPct}% margin, ${formatGBP(m.profit)} profit)`)
        .join("; ")}.`,
      source: `MenuItem price & costPrice records (${ctx.locationName})`,
      provider: "deterministic-sql",
    };
  }

  if (q.includes("wast")) {
    const wasteMovements = await prisma.inventoryMovement.findMany({
      where: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        type: "WASTE",
      },
      include: { ingredient: true },
      orderBy: { createdAt: "desc" },
    });
    const totalCost = wasteMovements.reduce(
      (s, w) => s + Math.abs(w.quantity) * w.ingredient.costPerUnit,
      0
    );
    return {
      answer:
        wasteMovements.length > 0
          ? `${wasteMovements.length} wastage event(s) logged at ${ctx.locationName}, totalling ${formatGBP(
              totalCost
            )} in ingredient cost (${wasteMovements
              .map((w) => `${w.ingredient.name}: ${Math.abs(w.quantity)} ${w.ingredient.unit}`)
              .join(", ")}).`
          : `Zero wastage movements logged at ${ctx.locationName}.`,
      source: `InventoryMovement (type = WASTE) joined with Ingredient costPerUnit`,
      provider: "deterministic-sql",
    };
  }

  if (q.includes("low") || q.includes("purchas") || q.includes("stock") || q.includes("ingredient")) {
    const ingredients = await prisma.ingredient.findMany({
      where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
      include: { supplier: true },
    });
    const low = ingredients.filter((i) => i.currentStock <= i.reorderPoint);
    return {
      answer:
        low.length > 0
          ? `${low.length} ingredient(s) are at or below reorder point at ${ctx.locationName}. Recommended purchases to reach par: ${low
              .map(
                (i) =>
                  `${i.name}: order ${(i.parLevel - i.currentStock).toFixed(1)} ${i.unit} from ${
                    i.supplier?.name ?? "approved supplier"
                  }`
              )
              .join("; ")}.`
          : `All ${ingredients.length} ingredients at ${ctx.locationName} are above reorder thresholds.`,
      source: `Ingredient & Supplier tables (${ctx.locationName})`,
      provider: "deterministic-sql",
    };
  }

  if (q.includes("channel")) {
    const orders = await prisma.order.findMany({
      where: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        status: { not: "CANCELLED" },
      },
    });
    const byCh = new Map<string, { count: number; total: number }>();
    for (const o of orders) {
      const prev = byCh.get(o.channel) ?? { count: 0, total: 0 };
      byCh.set(o.channel, { count: prev.count + 1, total: prev.total + o.total });
    }
    const ranked = [...byCh.entries()].sort((a, b) => b[1].total - a[1].total);
    return {
      answer: `Channel performance at ${ctx.locationName}: ${ranked
        .map(([ch, s]) => `${ch}: ${formatGBP(s.total)} (${s.count} orders)`)
        .join("; ")}.`,
      source: `Order table grouped by channel (${ctx.locationName})`,
      provider: "deterministic-sql",
    };
  }

  if (q.includes("customer") || q.includes("return")) {
    const returning = await prisma.customer.findMany({
      where: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        totalVisits: { gt: 1 },
      },
      orderBy: { totalVisits: "desc" },
    });
    return {
      answer:
        returning.length > 0
          ? `${returning.length} returning guest(s) at ${ctx.locationName}: ${returning
              .map((c) => `${c.name} (${c.totalVisits} visits, ${formatGBP(c.totalSpent)})`)
              .join("; ")}.`
          : `No repeat guests recorded yet at ${ctx.locationName}.`,
      source: `Customer table (totalVisits > 1) for ${ctx.locationName}`,
      provider: "deterministic-sql",
    };
  }

  // General operational summary fallback
  const [orders, lowCount] = await Promise.all([
    prisma.order.findMany({
      where: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        status: { not: "CANCELLED" },
      },
    }),
    prisma.ingredient.count({
      where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
    }),
  ]);
  const totalSales = orders.reduce((s, o) => s + o.total, 0);
  return {
    answer: `Summary for ${ctx.locationName}: ${orders.length} active/completed orders totalling ${formatGBP(
      totalSales
    )}, across ${lowCount} tracked ingredients. Ask about today's sales, best-selling dishes, margins, low stock, wastage, channels, or returning customers.`,
    source: `Live Prisma queries scoped to ${ctx.locationName}`,
    provider: "deterministic-sql",
  };
}
