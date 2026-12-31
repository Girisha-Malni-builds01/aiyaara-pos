import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge, Surface } from "@/components/ui/badge";
import { formatGBP } from "@/lib/utils";

export default async function AiInventoryInsightsPage() {
  const ctx = await requireSessionContext("ai:read").catch(() => null);
  if (!ctx) redirect("/dashboard");

  const [ingredients, waste] = await Promise.all([
    prisma.ingredient.findMany({
      where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
      include: { supplier: { select: { name: true } } },
      orderBy: { currentStock: "asc" },
    }),
    prisma.inventoryMovement.findMany({
      where: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        type: "WASTE",
      },
      include: { ingredient: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const atRisk = ingredients.filter((i) => i.currentStock <= i.reorderPoint);
  const wasteCost = waste.reduce(
    (s, w) => s + Math.abs(w.quantity) * w.ingredient.costPerUnit,
    0
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory & Wastage Insights"
        description={`Purchase recommendations and wastage cost tracking for ${ctx.locationName}.`}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Surface className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="type-h2">Recommended purchases ({atRisk.length})</h2>
            <Badge variant="neutral">Source: Ingredient &amp; Supplier</Badge>
          </div>
          {atRisk.length === 0 ? (
            <p className="text-[14px] text-[var(--text-secondary)]">
              No immediate reorder risks detected.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {atRisk.map((ing) => (
                <div key={ing.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-[14px]">{ing.name}</p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      Order {(ing.parLevel - ing.currentStock).toFixed(1)} {ing.unit} ·{" "}
                      {ing.supplier?.name ?? "Default supplier"}
                    </p>
                  </div>
                  <Badge variant="warning">
                    {ing.currentStock} {ing.unit} left
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Surface>

        <Surface className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="type-h2">Wastage log ({formatGBP(wasteCost)})</h2>
            <Badge variant="neutral">Source: InventoryMovement</Badge>
          </div>
          {waste.length === 0 ? (
            <p className="text-[14px] text-[var(--text-secondary)]">
              No wastage recorded.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {waste.map((w) => (
                <div key={w.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-[14px]">{w.ingredient.name}</p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      {w.reason ?? "Logged waste"}
                    </p>
                  </div>
                  <Badge variant="danger">
                    {Math.abs(w.quantity)} {w.ingredient.unit} (
                    {formatGBP(Math.abs(w.quantity) * w.ingredient.costPerUnit)})
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Surface>
      </div>
    </div>
  );
}
