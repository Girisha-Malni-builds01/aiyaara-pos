import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Surface } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatGBP } from "@/lib/utils";

export default async function AiProfitabilityPage() {
  const ctx = await requireSessionContext("ai:read").catch(() => null);
  if (!ctx) redirect("/dashboard");

  const items = await prisma.menuItem.findMany({
    where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
    include: { category: { select: { name: true } } },
  });

  const ranked = [...items]
    .map((m) => ({
      ...m,
      profit: m.price - m.costPrice,
      marginPct: m.price > 0 ? Math.round(((m.price - m.costPrice) / m.price) * 100) : 0,
    }))
    .sort((a, b) => b.marginPct - a.marginPct);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Menu Profitability"
        description={`Gross margin ranking across all dishes at ${ctx.locationName}.`}
      />
      <Surface>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Dish</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Food Cost</TableHead>
              <TableHead>Gross Profit</TableHead>
              <TableHead>Margin %</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ranked.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="font-medium">{m.name}</TableCell>
                <TableCell className="text-[var(--text-secondary)]">
                  {m.category.name}
                </TableCell>
                <TableCell className="tabular-nums">{formatGBP(m.price)}</TableCell>
                <TableCell className="tabular-nums">{formatGBP(m.costPrice)}</TableCell>
                <TableCell className="tabular-nums font-medium">
                  {formatGBP(m.profit)}
                </TableCell>
                <TableCell className="tabular-nums font-semibold">
                  {m.marginPct}%
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Surface>
    </div>
  );
}
