import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";

const createOrderSchema = z.object({
  channel: z
    .enum(["POS", "ONLINE", "DELIVEROO", "UBER_EATS", "JUST_EAT", "PHONE", "QR"])
    .default("POS"),
  fulfilmentType: z.enum(["DINE_IN", "COLLECTION", "DELIVERY"]).default("DINE_IN"),
  tableId: z.string().optional().nullable(),
  customerId: z.string().optional().nullable(),
  guestName: z.string().max(120).optional(),
  notes: z.string().max(500).optional(),
  discount: z.number().min(0).max(500).default(0),
  isHeld: z.boolean().default(false),
  priority: z.enum(["NORMAL", "RUSH"]).default("NORMAL"),
  idempotencyKey: z.string().optional(),
  paymentMethod: z
    .enum(["CARD", "CASH", "ONLINE", "AGGREGATOR", "SPLIT"])
    .optional(),
  splitPayments: z
    .array(
      z.object({
        method: z.enum(["CARD", "CASH"]),
        amount: z.number().positive(),
      })
    )
    .optional(),
  tipAmount: z.number().min(0).max(500).default(0),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
        modifierIds: z.array(z.string()).default([]),
        notes: z.string().max(200).optional(),
      })
    )
    .min(1, "At least one item is required"),
});

export async function GET(req: Request) {
  try {
    const ctx = await requireSessionContext("orders:read");
    const url = new URL(req.url);
    const channel = url.searchParams.get("channel");
    const status = url.searchParams.get("status");
    const search = url.searchParams.get("q")?.trim();
    const heldOnly = url.searchParams.get("held") === "1";

    const orders = await prisma.order.findMany({
      where: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        ...(channel && channel !== "ALL" ? { channel: channel as never } : {}),
        ...(status && status !== "ALL" ? { status: status as never } : {}),
        ...(heldOnly ? { isHeld: true } : {}),
        ...(search
          ? {
              OR: [
                { orderNumber: { contains: search, mode: "insensitive" } },
                { guestName: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        items: true,
        table: { select: { id: true, number: true, name: true } },
        payments: true,
        customer: { select: { id: true, name: true, phone: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 80,
    });

    return NextResponse.json({ orders });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("orders:write");
    const body = createOrderSchema.parse(await req.json());

    if (body.idempotencyKey) {
      const dup = await prisma.order.findUnique({
        where: { idempotencyKey: body.idempotencyKey },
        include: { items: true, table: true, payments: true },
      });
      if (dup) {
        return NextResponse.json({ order: dup, duplicate: true });
      }
    }

    const menuItems = await prisma.menuItem.findMany({
      where: {
        id: { in: body.items.map((i) => i.menuItemId) },
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
      },
      include: {
        modifiers: true,
        allergens: { include: { allergen: true } },
      },
    });

    const itemMap = new Map(menuItems.map((m) => [m.id, m]));
    let rawTotal = 0;

    const orderLines = body.items.map((line) => {
      const mi = itemMap.get(line.menuItemId);
      if (!mi) throw new Error(`Menu item ${line.menuItemId} not found`);
      if (!mi.isAvailable) {
        throw new Error(`${mi.name} is currently unavailable (86'd)`);
      }

      const chosenMods = mi.modifiers.filter((m) =>
        line.modifierIds.includes(m.id)
      );
      const modPrice = chosenMods.reduce((s, m) => s + m.price, 0);
      const unitPrice = Number((mi.price + modPrice).toFixed(2));
      const lineTotal = Number((unitPrice * line.quantity).toFixed(2));
      rawTotal += lineTotal;

      const allergenCodes = mi.allergens.map((a) => a.allergen.code);
      return {
        menuItemId: mi.id,
        name:
          chosenMods.length > 0
            ? `${mi.name} (${chosenMods.map((m) => m.name).join(", ")})`
            : mi.name,
        quantity: line.quantity,
        unitPrice,
        totalPrice: lineTotal,
        modifiers: chosenMods.map((m) => ({ id: m.id, name: m.name, price: m.price })),
        notes: line.notes ?? null,
        station: mi.station,
        allergenWarning: allergenCodes.length > 0 ? allergenCodes.join(", ") : null,
      };
    });

    const discount = Math.min(rawTotal, Number(body.discount.toFixed(2)));
    const total = Math.max(0, Number((rawTotal - discount).toFixed(2)));
    const vatAmount = Number((total * 0.2).toFixed(2));
    const subtotal = Number((total - vatAmount).toFixed(2));
    const orderNumber = `${
      body.channel === "DELIVEROO"
        ? "DLV"
        : body.channel === "UBER_EATS"
          ? "UE"
          : body.channel === "JUST_EAT"
            ? "JE"
            : "ORD"
    }-${Math.floor(1000 + Math.random() * 9000)}`;

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
          orderNumber,
          idempotencyKey: body.idempotencyKey ?? null,
          channel: body.channel,
          fulfilmentType: body.fulfilmentType,
          status: body.isHeld ? "PENDING" : body.paymentMethod ? "PREPARING" : "PENDING",
          isHeld: body.isHeld,
          priority: body.priority,
          tableId: body.tableId ?? null,
          customerId: body.customerId ?? null,
          staffId: ctx.userId,
          guestName: body.guestName ?? (body.tableId ? "Dine-in" : "Walk-in"),
          notes: body.notes ?? null,
          subtotal,
          vatAmount,
          discount,
          total,
          items: { create: orderLines },
        },
        include: { items: true, table: true, payments: true },
      });

      if (!body.isHeld && body.splitPayments && body.splitPayments.length > 0) {
        for (const sp of body.splitPayments) {
          await tx.payment.create({
            data: {
              organisationId: ctx.organisationId,
              locationId: ctx.locationId,
              orderId: created.id,
              amount: sp.amount,
              method: sp.method,
              status: "PAID",
              reference: `SIM-SPLIT-${orderNumber}`,
            },
          });
        }
      } else if (!body.isHeld && body.paymentMethod) {
        await tx.payment.create({
          data: {
            organisationId: ctx.organisationId,
            locationId: ctx.locationId,
            orderId: created.id,
            amount: total,
            tipAmount: body.tipAmount,
            method: body.paymentMethod,
            status: "PAID",
            reference:
              body.paymentMethod === "CASH"
                ? `CASH-${orderNumber}`
                : `SIM-${body.paymentMethod}-${orderNumber}`,
          },
        });
      }

      if (body.tableId && !body.isHeld) {
        await tx.table.updateMany({
          where: {
            id: body.tableId,
            organisationId: ctx.organisationId,
            locationId: ctx.locationId,
          },
          data: { status: "OCCUPIED" },
        });
      }

      return created;
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
