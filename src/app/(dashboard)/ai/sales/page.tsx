import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge, Surface } from "@/components/ui/badge";
import { formatGBP } from "@/lib/utils";

function getSalesWindows() {
  const now = Date.now();
  return {
    sevenDaysAgo: new Date(now - 7 * 86400000),
    fourteenDaysAgo: new Date(now - 14 * 86400000),
  };
}

export default async function AiSalesInsightsPage() {
  const ctx = await requireSessionContext("ai:read").catch(() => null);
  if (!ctx) redirect("/dashboard");

  const { sevenDaysAgo, fourteenDaysAgo } = getSalesWindows();

  const [orders, prevOrders] = await Promise.all([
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

  const total = orders.reduce((s, o) => s + o.total, 0);
  const prevTotal = prevOrders.reduce((s, o) => s + o.total, 0);
  const avgCheque = orders.length > 0 ? total / orders.length : 0;

  const byChannel = orders.reduce<Record<string, { count: number; total: number }>>(
    (acc, o) => {
      acc[o.channel] = acc[o.channel] ?? { count: 0, total: 0 };
      acc[o.channel].count += 1;
      acc[o.channel].total += o.total;
      return acc;
    },
    {}
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales & Channel Insights"
        description={`Real-time channel performance and week-over-week comparison for ${ctx.locationName}.`}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Surface className="p-5 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Last 7 days revenue</p>
          <p className="text-[24px] font-semibold tabular-nums">{formatGBP(total)}</p>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Previous 7 days: {formatGBP(prevTotal)}
          </p>
        </Surface>
        <Surface className="p-5 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Average cheque</p>
          <p className="text-[24px] font-semibold tabular-nums">{formatGBP(avgCheque)}</p>
        </Surface>
        <Surface className="p-5 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Recorded orders</p>
          <p className="text-[24px] font-semibold tabular-nums">{orders.length}</p>
        </Surface>
      </div>

      <Surface className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="type-h2">Channel performance</h2>
          <Badge variant="neutral">Source: Order table</Badge>
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {Object.entries(byChannel)
            .sort((a, b) => b[1].total - a[1].total)
            .map(([channel, stats]) => (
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
    </div>
  );
}
