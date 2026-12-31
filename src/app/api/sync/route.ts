import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";

const syncSchema = z.object({
  eventType: z.enum([
    "OFFLINE_ORDER",
    "OFFLINE_KDS_UPDATE",
    "OFFLINE_INVENTORY_MOVEMENT",
    "OFFLINE_RESERVATION",
  ]),
  idempotencyKey: z.string().min(3),
  payload: z.record(z.string(), z.unknown()),
});

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("orders:write");
    const body = syncSchema.parse(await req.json());

    if (body.eventType === "OFFLINE_ORDER") {
      // Idempotency check: prevent duplicate orders
      const existing = await prisma.order.findUnique({
        where: { idempotencyKey: body.idempotencyKey },
      });
      if (existing) {
        return NextResponse.json({ duplicate: true, order: existing });
      }

      const p = body.payload as {
        channel?: "POS" | "ONLINE" | "PHONE" | "QR";
        tableId?: string | null;
        guestName?: string;
        notes?: string;
        paymentMethod?: "CASH" | "CARD";
        discount?: number;
        items: Array<{ menuItemId: string; quantity: number; notes?: string }>;
      };

      const menuItems = await prisma.menuItem.findMany({
        where: {
          id: { in: (p.items ?? []).map((i) => i.menuItemId) },
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
        },
      });
      const itemMap = new Map(menuItems.map((m) => [m.id, m]));

      let total = 0;
      const lines = (p.items ?? []).map((l) => {
        const mi = itemMap.get(l.menuItemId);
        if (!mi) throw new Error(`Menu item ${l.menuItemId} not found`);
        const lineTotal = Number((mi.price * l.quantity).toFixed(2));
        total += lineTotal;
        return {
          menuItemId: mi.id,
          name: mi.name,
          quantity: l.quantity,
          unitPrice: mi.price,
          totalPrice: lineTotal,
          notes: l.notes ?? null,
          station: mi.station,
        };
      });

      const discount = Number((p.discount ?? 0).toFixed(2));
      total = Math.max(0, Number((total - discount).toFixed(2)));
      const vatAmount = Number((total * 0.2).toFixed(2));
      const subtotal = Number((total - vatAmount).toFixed(2));
      const orderNumber = `OFF-${Math.floor(1000 + Math.random() * 9000)}`;

      const order = await prisma.$transaction(async (tx) => {
        const created = await tx.order.create({
          data: {
            organisationId: ctx.organisationId,
            locationId: ctx.locationId,
            orderNumber,
            idempotencyKey: body.idempotencyKey,
            channel: p.channel ?? "POS",
            status: "PENDING",
            tableId: p.tableId ?? null,
            staffId: ctx.userId,
            guestName: p.guestName ?? "Offline POS",
            notes: p.notes ?? null,
            subtotal,
            vatAmount,
            discount,
            total,
            items: { create: lines },
          },
        });

        // Only record cash payment offline; card payments require live provider confirmation
        if (p.paymentMethod === "CASH") {
          await tx.payment.create({
            data: {
              organisationId: ctx.organisationId,
              locationId: ctx.locationId,
              orderId: created.id,
              amount: total,
              method: "CASH",
              status: "PAID",
              reference: `CASH-OFF-${orderNumber}`,
            },
          });
        }

        await tx.syncEvent.create({
          data: {
            organisationId: ctx.organisationId,
            locationId: ctx.locationId,
            eventType: body.eventType,
            payload: body.payload as never,
            status: "SYNCED",
            syncedAt: new Date(),
          },
        });

        return created;
      });

      return NextResponse.json({ order }, { status: 201 });
    }

    if (body.eventType === "OFFLINE_KDS_UPDATE") {
      const p = body.payload as { orderId: string; status: string };
      await prisma.order.updateMany({
        where: {
          id: p.orderId,
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
        },
        data: { status: p.status as never },
      });
    }

    if (body.eventType === "OFFLINE_INVENTORY_MOVEMENT") {
      const p = body.payload as {
        ingredientId: string;
        type: "RESTOCK" | "USAGE" | "WASTE" | "ADJUSTMENT";
        quantity: number;
        reason?: string;
      };
      const ing = await prisma.ingredient.findFirst({
        where: {
          id: p.ingredientId,
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
        },
      });
      if (ing) {
        const delta =
          p.type === "USAGE" || p.type === "WASTE"
            ? -Math.abs(p.quantity)
            : Math.abs(p.quantity);
        await prisma.$transaction([
          prisma.ingredient.update({
            where: { id: ing.id },
            data: { currentStock: Math.max(0, Number((ing.currentStock + delta).toFixed(2))) },
          }),
          prisma.inventoryMovement.create({
            data: {
              organisationId: ctx.organisationId,
              locationId: ctx.locationId,
              ingredientId: ing.id,
              userId: ctx.userId,
              type: p.type,
              quantity: delta,
              reason: p.reason ?? "Offline queued movement",
            },
          }),
        ]);
      }
    }

    if (body.eventType === "OFFLINE_RESERVATION") {
      const p = body.payload as {
        guestName: string;
        guestPhone: string;
        partySize: number;
        reservedAt: string;
        notes?: string;
      };
      await prisma.reservation.create({
        data: {
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
          guestName: p.guestName,
          guestPhone: p.guestPhone,
          partySize: p.partySize,
          reservedAt: new Date(p.reservedAt),
          notes: p.notes ?? null,
          source: "OFFLINE_PROVISIONAL",
          isProvisional: true,
        },
      });
    }

    await prisma.syncEvent.create({
      data: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        eventType: body.eventType,
        payload: body.payload as never,
        status: "SYNCED",
        syncedAt: new Date(),
      },
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
