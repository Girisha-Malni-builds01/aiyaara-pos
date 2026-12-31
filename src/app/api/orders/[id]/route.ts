import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";
import { deductInventoryForOrder } from "@/modules/inventory/deduction";

const patchOrderSchema = z.object({
  status: z
    .enum([
      "PENDING",
      "ACCEPTED",
      "PREPARING",
      "READY",
      "SERVED",
      "COMPLETED",
      "CANCELLED",
      "REFUNDED",
    ])
    .optional(),
  isHeld: z.boolean().optional(),
  priority: z.enum(["NORMAL", "RUSH"]).optional(),
  tableId: z.string().nullable().optional(),
  completeItemId: z.string().optional(),
  removeItemId: z.string().optional(),
  refundAmount: z.number().positive().optional(),
  recordPayment: z
    .object({
      method: z.enum(["CARD", "CASH", "SPLIT"]),
      amount: z.number().positive(),
    })
    .optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireSessionContext("orders:write");
    const { id } = await params;
    const body = patchOrderSchema.parse(await req.json());

    const existing = await prisma.order.findFirst({
      where: {
        id,
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
      },
      include: { items: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (body.completeItemId) {
        await tx.orderItem.updateMany({
          where: { id: body.completeItemId, orderId: existing.id },
          data: { status: "READY" },
        });
      }

      if (body.removeItemId) {
        await tx.orderItem.deleteMany({
          where: { id: body.removeItemId, orderId: existing.id },
        });
        const remaining = await tx.orderItem.findMany({
          where: { orderId: existing.id },
        });
        const newTotal = Math.max(
          0,
          Number(
            (
              remaining.reduce((s, i) => s + i.totalPrice, 0) - existing.discount
            ).toFixed(2)
          )
        );
        const vatAmount = Number((newTotal * 0.2).toFixed(2));
        await tx.order.update({
          where: { id: existing.id },
          data: {
            total: newTotal,
            vatAmount,
            subtotal: Number((newTotal - vatAmount).toFixed(2)),
          },
        });
      }

      if (body.recordPayment) {
        await tx.payment.create({
          data: {
            organisationId: ctx.organisationId,
            locationId: ctx.locationId,
            orderId: existing.id,
            amount: body.recordPayment.amount,
            method: body.recordPayment.method,
            status: "PAID",
            reference: `${body.recordPayment.method}-${existing.orderNumber}`,
          },
        });
      }

      if (body.refundAmount && body.status === "REFUNDED") {
        await tx.payment.create({
          data: {
            organisationId: ctx.organisationId,
            locationId: ctx.locationId,
            orderId: existing.id,
            amount: -Math.abs(body.refundAmount),
            method: "CARD",
            status: "REFUNDED",
            reference: `REFUND-${existing.orderNumber}`,
          },
        });
      }

      // Table transfer
      if (body.tableId !== undefined && body.tableId !== existing.tableId) {
        if (existing.tableId) {
          await tx.table.updateMany({
            where: { id: existing.tableId, organisationId: ctx.organisationId },
            data: { status: "AVAILABLE" },
          });
        }
        if (body.tableId) {
          await tx.table.updateMany({
            where: { id: body.tableId, organisationId: ctx.organisationId },
            data: { status: "OCCUPIED" },
          });
        }
      }

      const order = await tx.order.update({
        where: { id: existing.id },
        data: {
          ...(body.status ? { status: body.status } : {}),
          ...(typeof body.isHeld === "boolean" ? { isHeld: body.isHeld } : {}),
          ...(body.priority ? { priority: body.priority } : {}),
          ...(body.tableId !== undefined ? { tableId: body.tableId } : {}),
          ...(body.refundAmount ? { refundedAmount: body.refundAmount } : {}),
        },
        include: { items: true, table: true, payments: true },
      });

      if (body.status === "COMPLETED") {
        await deductInventoryForOrder(
          tx,
          existing.id,
          ctx.organisationId,
          ctx.locationId,
          ctx.userId
        );
      }

      if (
        existing.tableId &&
        (body.status === "COMPLETED" ||
          body.status === "CANCELLED" ||
          body.status === "REFUNDED")
      ) {
        await tx.table.updateMany({
          where: {
            id: existing.tableId,
            organisationId: ctx.organisationId,
            locationId: ctx.locationId,
          },
          data: { status: "CLEANING" },
        });
      }

      return order;
    });

    return NextResponse.json({ order: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
