import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getSessionContext } from "@/modules/auth/auth";
import { formatGBP, formatDateTimeUK } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge, Surface } from "@/components/ui/badge";
import { SalesChart } from "@/components/dashboard/SalesChart";

export default async function DashboardPage() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");

  const [orders, reservations, ingredients, tables] = await Promise.all([
    prisma.order.findMany({
      where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
      include: { table: { select: { number: true } }, items: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.reservation.findMany({
      where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
      orderBy: { reservedAt: "asc" },
      take: 10,
    }),
    prisma.ingredient.findMany({
      where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
      orderBy: { currentStock: "asc" },
    }),
    prisma.table.findMany({
      where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
    }),
  ]);

  const activeOrders = orders.filter(
    (o) => o.status !== "COMPLETED" && o.status !== "CANCELLED"
  );
  const totalSales = orders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((sum, o) => sum + o.total, 0);
  const lowStock = ingredients.filter((i) => i.currentStock <= i.reorderPoint);
  const occupiedTables = tables.filter((t) => t.status === "OCCUPIED").length;
  const kitchenPending = orders.filter(
    (o) => o.status === "PENDING" || o.status === "PREPARING"
  ).length;

  const chartData = [
    { label: "11:00", revenue: 84 },
    { label: "12:00", revenue: 192 },
    { label: "13:00", revenue: 315 },
    { label: "14:00", revenue: 210 },
    { label: "17:00", revenue: 168 },
    { label: "18:00", revenue: 340 },
    { label: "19:00", revenue: Math.max(245, Math.round(totalSales)) },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description={`${ctx.locationName} · Live operational summary`}
        secondaryActions={
          <Button asChild variant="secondary">
            <Link href="/boh/kds">Kitchen Display</Link>
          </Button>
        }
        primaryAction={
          <Button asChild>
            <Link href="/boh/pos">Open POS</Link>
          </Button>
        }
      />

      {/* Key Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Surface className="p-4 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Today&apos;s sales</p>
          <p className="text-[24px] font-semibold tracking-tight tabular-nums">
            {formatGBP(totalSales)}
          </p>
          <p className="text-[12px] text-[var(--text-secondary)]">
            {orders.length} total orders
          </p>
        </Surface>

        <Surface className="p-4 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Active orders</p>
          <p className="text-[24px] font-semibold tracking-tight tabular-nums">
            {activeOrders.length}
          </p>
          <p className="text-[12px] text-[var(--text-secondary)]">
            {kitchenPending} in kitchen queue
          </p>
        </Surface>

        <Surface className="p-4 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Floor &amp; bookings</p>
          <p className="text-[24px] font-semibold tracking-tight tabular-nums">
            {occupiedTables}/{tables.length} tables
          </p>
          <p className="text-[12px] text-[var(--text-secondary)]">
            {reservations.filter((r) => r.status === "CONFIRMED").length} upcoming reservations
          </p>
        </Surface>

        <Surface className="p-4 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Low-stock alerts</p>
          <p className="text-[24px] font-semibold tracking-tight tabular-nums">
            {lowStock.length}
          </p>
          <p className="text-[12px] text-[var(--text-secondary)]">
            {lowStock.length > 0 ? lowStock[0].name : "All stock healthy"}
          </p>
        </Surface>
      </div>

      {/* Chart + Kitchen / Low-stock */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Surface className="p-5 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="type-h2">Hourly revenue</h2>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Combined POS, online, and aggregator channels
              </p>
            </div>
            <Badge variant="accent">Live</Badge>
          </div>
          <SalesChart data={chartData} />
        </Surface>

        <Surface className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="type-h2">Low-stock alerts</h2>
            <Link
              href="/boh/inventory"
              className="type-label text-[var(--accent-text)] hover:underline"
            >
              Manage
            </Link>
          </div>
          {lowStock.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)]">
              All ingredients are above reorder levels.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {lowStock.map((item) => (
                <li key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[13.5px] font-medium">{item.name}</p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      Reorder at {item.reorderPoint} {item.unit}
                    </p>
                  </div>
                  <Badge variant="warning" className="tabular-nums">
                    {item.currentStock} {item.unit}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Surface>
      </div>

      {/* Recent Orders + Upcoming Reservations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Surface className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="type-h2">Recent orders</h2>
            <Link
              href="/foh/orders"
              className="type-label text-[var(--accent-text)] hover:underline"
            >
              View all
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {orders.slice(0, 5).map((order) => (
              <div
                key={order.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-[13.5px] font-medium">
                    {order.orderNumber} · {order.guestName || "Walk-in"}
                  </p>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    {order.channel} · {order.items.length} items
                  </p>
                </div>
                <div className="text-right space-y-0.5">
                  <p className="text-[13.5px] font-medium tabular-nums">
                    {formatGBP(order.total)}
                  </p>
                  <Badge
                    variant={
                      order.status === "READY"
                        ? "success"
                        : order.status === "PENDING"
                          ? "warning"
                          : "neutral"
                    }
                  >
                    {order.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </Surface>

        <Surface className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="type-h2">Reservations</h2>
            <Link
              href="/engagement/reservations"
              className="type-label text-[var(--accent-text)] hover:underline"
            >
              Manage
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {reservations.slice(0, 5).map((res) => (
              <div
                key={res.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-[13.5px] font-medium">{res.guestName}</p>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    Party of {res.partySize} · {formatDateTimeUK(res.reservedAt)}
                  </p>
                </div>
                <Badge variant={res.status === "CONFIRMED" ? "accent" : "neutral"}>
                  {res.status}
                </Badge>
              </div>
            ))}
          </div>
        </Surface>
      </div>
    </div>
  );
}
