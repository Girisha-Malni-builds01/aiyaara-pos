import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge, Surface } from "@/components/ui/badge";
import { formatGBP } from "@/lib/utils";

export default async function AiCustomerInsightsPage() {
  const ctx = await requireSessionContext("ai:read").catch(() => null);
  if (!ctx) redirect("/dashboard");

  const customers = await prisma.customer.findMany({
    where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
    orderBy: { totalSpent: "desc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Insights"
        description={`Guest retention and dietary patterns for ${ctx.locationName}.`}
      />
      <Surface className="p-5 divide-y divide-[var(--border-subtle)]">
        {customers.map((c) => (
          <div key={c.id} className="py-3 flex items-center justify-between">
            <div>
              <p className="font-medium text-[14px]">{c.name}</p>
              <p className="text-[12px] text-[var(--text-muted)]">
                {c.totalVisits} visits · Dietary: {c.dietaryNotes ?? "Standard"}
              </p>
            </div>
            <div className="text-right space-y-1">
              <p className="font-medium tabular-nums">{formatGBP(c.totalSpent)}</p>
              <Badge variant="accent">{c.loyaltyTier}</Badge>
            </div>
          </div>
        ))}
      </Surface>
    </div>
  );
}
