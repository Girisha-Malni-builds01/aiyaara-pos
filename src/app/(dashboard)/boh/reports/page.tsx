import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Surface } from "@/components/ui/badge";
import { formatGBP } from "@/lib/utils";

export default async function ReportsPage() {
  const ctx = await requireSessionContext("reports:operational").catch(() => null);
  if (!ctx) redirect("/dashboard");

  const orders = await prisma.order.findMany({
    where: {
      organisationId: ctx.organisationId,
      locationId: ctx.locationId,
    },
    include: { items: true },
  });

  const activeOrders = orders.filter(
    (o) => o.status !== "CANCELLED" && o.status !== "REFUNDED"
  );
  const grossSales = activeOrders.reduce((s, o) => s + o.total, 0);
  const vatTotal = activeOrders.reduce((s, o) => s + o.vatAmount, 0);
  const netSales = grossSales - vatTotal;
  const totalDiscounts = activeOrders.reduce((s, o) => s + o.discount, 0);
  const totalRefunds = orders
    .filter((o) => o.status === "REFUNDED")
    .reduce((s, o) => s + o.refundedAmount, 0);

  const byChannel = activeOrders.reduce<Record<string, { count: number; total: number }>>(
    (acc, o) => {
      acc[o.channel] = acc[o.channel] ?? { count: 0, total: 0 };
      acc[o.channel].count += 1;
      acc[o.channel].total += o.total;
      return acc;
    },
    {}
  );

  const byProduct = new Map<string, { qty: number; total: number }>();
  for (const o of activeOrders) {
    for (const i of o.items) {
      const prev = byProduct.get(i.name) ?? { qty: 0, total: 0 };
      byProduct.set(i.name, { qty: prev.qty + i.quantity, total: prev.total + i.totalPrice });
    }
  }
  const topProducts = [...byProduct.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <PageHeader
        title="End-of-Day Reports"
        description={`Z-Read, UK VAT summary, channel mix, and product performance for ${ctx.locationName}.`}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Surface className="p-5 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Gross sales (incl. VAT)</p>
          <p className="text-[24px] font-semibold tabular-nums">{formatGBP(grossSales)}</p>
        </Surface>
        <Surface className="p-5 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Net sales</p>
          <p className="text-[24px] font-semibold tabular-nums">{formatGBP(netSales)}</p>
        </Surface>
        <Surface className="p-5 space-y-1">
          <p className="type-label text-[var(--text-muted)]">UK VAT (20%)</p>
          <p className="text-[24px] font-semibold tabular-nums">{formatGBP(vatTotal)}</p>
        </Surface>
        <Surface className="p-5 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Discounts &amp; Refunds</p>
          <p className="text-[20px] font-semibold tabular-nums">
            {formatGBP(totalDiscounts)} / {formatGBP(totalRefunds)}
          </p>
        </Surface>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Surface className="p-5 space-y-4">
          <h2 className="type-h2">Sales by channel</h2>
          <div className="divide-y divide-[var(--border-subtle)]">
            {Object.entries(byChannel).map(([channel, stats]) => (
              <div key={channel} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-[14px]">{channel}</p>
                  <p className="text-[12px] text-[var(--text-muted)]">{stats.count} orders</p>
                </div>
                <p className="font-semibold tabular-nums">{formatGBP(stats.total)}</p>
              </div>
            ))}
          </div>
        </Surface>

        <Surface className="p-5 space-y-4">
          <h2 className="type-h2">Sales by product</h2>
          <div className="divide-y divide-[var(--border-subtle)]">
            {topProducts.map(([name, stats]) => (
              <div key={name} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-[14px]">{name}</p>
                  <p className="text-[12px] text-[var(--text-muted)]">{stats.qty} sold</p>
                </div>
                <p className="font-semibold tabular-nums">{formatGBP(stats.total)}</p>
              </div>
            ))}
          </div>
        </Surface>
      </div>
    </div>
  );
}
