import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge, Surface } from "@/components/ui/badge";
import { formatGBP } from "@/lib/utils";

export default async function OnlineOrderingPage() {
  const ctx = await requireSessionContext("orders:read").catch(() => null);
  if (!ctx) redirect("/dashboard");

  const [onlineOrders, menuItems] = await Promise.all([
    prisma.order.findMany({
      where: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        channel: "ONLINE",
      },
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.menuItem.findMany({
      where: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        isAvailable: true,
      },
      take: 8,
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Online Ordering"
        description={`Direct click-and-collect & delivery storefront for ${ctx.locationName}.`}
        primaryAction={
          <Button asChild>
            <Link href="/order/crispy-dosa" target="_blank">
              Open storefront
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Surface className="p-5 space-y-3">
          <h2 className="type-h2">Direct online orders</h2>
          {onlineOrders.length === 0 ? (
            <p className="text-[13px] text-[var(--text-muted)]">No direct online orders yet.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {onlineOrders.map((o) => (
                <div key={o.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-[14px]">
                      {o.orderNumber} · {o.guestName}
                    </p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      {o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-medium tabular-nums">{formatGBP(o.total)}</p>
                    <Badge variant="accent">{o.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>

        <Surface className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="type-h2">Published storefront dishes</h2>
            <Badge variant="success">Accepting orders</Badge>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {menuItems.map((m) => (
              <div key={m.id} className="py-2.5 flex items-center justify-between">
                <span className="text-[14px] font-medium">{m.name}</span>
                <span className="text-[14px] tabular-nums">{formatGBP(m.price)}</span>
              </div>
            ))}
          </div>
        </Surface>
      </div>
    </div>
  );
}
