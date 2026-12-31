import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge, Surface } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatGBP, formatDateTimeUK } from "@/lib/utils";

export default async function BillingPage() {
  const ctx = await requireSessionContext("billing:read").catch(() => null);
  if (!ctx) redirect("/dashboard");

  const payments = await prisma.payment.findMany({
    where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
    include: { order: { select: { orderNumber: true, channel: true } } },
    orderBy: { processedAt: "desc" },
    take: 50,
  });

  const totalPaid = payments
    .filter((p) => p.status === "PAID")
    .reduce((s, p) => s + p.amount, 0);
  const totalRefunded = payments
    .filter((p) => p.status === "REFUNDED")
    .reduce((s, p) => s + Math.abs(p.amount), 0);
  const totalTips = payments.reduce((s, p) => s + p.tipAmount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing & Payments"
        description={`Immutable payment & refund ledger for ${ctx.locationName}. Card payments run in clearly labelled sandbox mode.`}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Surface className="p-4 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Settled volume</p>
          <p className="text-[22px] font-semibold tabular-nums">{formatGBP(totalPaid)}</p>
        </Surface>
        <Surface className="p-4 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Refunds issued</p>
          <p className="text-[22px] font-semibold tabular-nums">{formatGBP(totalRefunded)}</p>
        </Surface>
        <Surface className="p-4 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Tips collected</p>
          <p className="text-[22px] font-semibold tabular-nums">{formatGBP(totalTips)}</p>
        </Surface>
        <Surface className="p-4 space-y-1">
          <p className="type-label text-[var(--text-muted)]">Transactions</p>
          <p className="text-[22px] font-semibold tabular-nums">{payments.length}</p>
        </Surface>
      </div>

      <Surface>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reference</TableHead>
              <TableHead>Order</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Tip</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Processed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">
                  {p.reference ?? p.id.slice(0, 8)}
                </TableCell>
                <TableCell>{p.order.orderNumber}</TableCell>
                <TableCell>
                  <Badge variant="neutral">{p.method}</Badge>
                </TableCell>
                <TableCell className="tabular-nums">{formatGBP(p.amount)}</TableCell>
                <TableCell className="tabular-nums text-[var(--text-secondary)]">
                  {formatGBP(p.tipAmount)}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      p.status === "PAID"
                        ? "success"
                        : p.status === "REFUNDED"
                          ? "danger"
                          : "warning"
                    }
                  >
                    {p.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-[var(--text-secondary)]">
                  {formatDateTimeUK(p.processedAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Surface>
    </div>
  );
}
