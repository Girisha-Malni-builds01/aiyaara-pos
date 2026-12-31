import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";

const poActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_PO"),
    supplierId: z.string().min(1),
    ingredientName: z.string().min(1),
    quantity: z.number().positive(),
    unitCost: z.number().positive(),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("RECEIVE_PO"),
    poId: z.string().min(1),
  }),
]);

export async function GET() {
  try {
    const ctx = await requireSessionContext("suppliers:read");
    const [suppliers, purchaseOrders, ingredients] = await Promise.all([
      prisma.supplier.findMany({
        where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
        orderBy: { name: "asc" },
      }),
      prisma.purchaseOrder.findMany({
        where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
        include: { supplier: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.ingredient.findMany({
        where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
        orderBy: { name: "asc" },
      }),
    ]);
    return NextResponse.json({ suppliers, purchaseOrders, ingredients });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("suppliers:write");
    const body = poActionSchema.parse(await req.json());

    if (body.action === "CREATE_PO") {
      const poNumber = `PO-${Math.floor(1000 + Math.random() * 9000)}`;
      const po = await prisma.purchaseOrder.create({
        data: {
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
          supplierId: body.supplierId,
          poNumber,
          status: "ORDERED",
          items: [
            {
              name: body.ingredientName,
              quantity: body.quantity,
              unit: "kg",
              unitCost: body.unitCost,
            },
          ],
          totalAmount: Number((body.quantity * body.unitCost).toFixed(2)),
          expectedAt: new Date(Date.now() + 2 * 86400000),
          notes: body.notes ?? null,
        },
        include: { supplier: { select: { name: true } } },
      });
      return NextResponse.json({ po }, { status: 201 });
    }

    const po = await prisma.purchaseOrder.findFirst({
      where: {
        id: body.poId,
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
      },
    });
    if (!po || po.status === "RECEIVED") {
      return NextResponse.json(
        { error: "PO not found or already received" },
        { status: 400 }
      );
    }

    const items = (po.items as Array<{ name: string; quantity: number }>) ?? [];
    await prisma.$transaction(async (tx) => {
      for (const line of items) {
        const ing = await tx.ingredient.findFirst({
          where: {
            organisationId: ctx.organisationId,
            locationId: ctx.locationId,
            name: line.name,
          },
        });
        if (ing) {
          await tx.ingredient.update({
            where: { id: ing.id },
            data: {
              currentStock: Number((ing.currentStock + line.quantity).toFixed(2)),
            },
          });
          await tx.inventoryMovement.create({
            data: {
              organisationId: ctx.organisationId,
              locationId: ctx.locationId,
              ingredientId: ing.id,
              userId: ctx.userId,
              type: "RESTOCK",
              quantity: line.quantity,
              reason: `Goods received from ${po.poNumber}`,
            },
          });
        }
      }

      await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: "RECEIVED", receivedAt: new Date() },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
