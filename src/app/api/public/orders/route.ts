import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { handleApiError } from "@/lib/api/response";

const publicOrderSchema = z.object({
  slug: z.string().min(1),
  locationId: z.string().min(1),
  guestName: z.string().min(2).max(120),
  guestPhone: z.string().min(6).max(30),
  guestEmail: z.string().email().optional().or(z.literal("")),
  fulfilmentType: z.enum(["COLLECTION", "DELIVERY"]).default("COLLECTION"),
  scheduledFor: z.string().optional().nullable(),
  deliveryAddress: z.string().max(250).optional().nullable(),
  notes: z.string().max(300).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(30),
        modifierIds: z.array(z.string()).default([]),
      })
    )
    .min(1),
});

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const slug = url.searchParams.get("slug") || "crispy-dosa";
    const locationIdParam = url.searchParams.get("locationId");
    const trackOrderNumber = url.searchParams.get("orderNumber");

    const org = await prisma.organisation.findUnique({ where: { slug } });
    if (!org) {
      return NextResponse.json({ error: "Storefront not found" }, { status: 404 });
    }

    if (trackOrderNumber) {
      const order = await prisma.order.findFirst({
        where: {
          organisationId: org.id,
          orderNumber: trackOrderNumber,
        },
        include: {
          items: true,
          location: { select: { name: true, addressLine1: true, city: true } },
        },
      });
      if (!order) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }
      return NextResponse.json({ order });
    }

    const [restaurant, locations] = await Promise.all([
      prisma.restaurant.findFirst({ where: { organisationId: org.id } }),
      prisma.location.findMany({
        where: { organisationId: org.id, isActive: true },
        orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
      }),
    ]);

    const activeLoc =
      locations.find((l) => l.id === locationIdParam) ?? locations[0];
    if (!activeLoc) {
      return NextResponse.json({ error: "No active location" }, { status: 404 });
    }

    const [categories, items] = await Promise.all([
      prisma.menuCategory.findMany({
        where: { organisationId: org.id, locationId: activeLoc.id, isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.menuItem.findMany({
        where: { organisationId: org.id, locationId: activeLoc.id },
        include: {
          category: { select: { id: true, name: true } },
          modifiers: { where: { isAvailable: true } },
          allergens: { include: { allergen: true } },
        },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({
      restaurant,
      locations,
      activeLocation: activeLoc,
      categories,
      items,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = publicOrderSchema.parse(await req.json());
    const org = await prisma.organisation.findUnique({ where: { slug: body.slug } });
    if (!org) {
      return NextResponse.json({ error: "Storefront not found" }, { status: 404 });
    }

    const menuItems = await prisma.menuItem.findMany({
      where: {
        id: { in: body.items.map((i) => i.menuItemId) },
        organisationId: org.id,
        locationId: body.locationId,
        isAvailable: true,
      },
      include: { modifiers: true },
    });

    const itemMap = new Map(menuItems.map((m) => [m.id, m]));
    let total = 0;

    const lines = body.items.map((line) => {
      const mi = itemMap.get(line.menuItemId);
      if (!mi) throw new Error(`Dish ${line.menuItemId} is unavailable`);
      const chosenMods = mi.modifiers.filter((m) =>
        line.modifierIds.includes(m.id)
      );
      const modPrice = chosenMods.reduce((s, m) => s + m.price, 0);
      const unitPrice = Number((mi.price + modPrice).toFixed(2));
      const totalPrice = Number((unitPrice * line.quantity).toFixed(2));
      total += totalPrice;
      return {
        menuItemId: mi.id,
        name:
          chosenMods.length > 0
            ? `${mi.name} (${chosenMods.map((m) => m.name).join(", ")})`
            : mi.name,
        quantity: line.quantity,
        unitPrice,
        totalPrice,
        modifiers: chosenMods.map((m) => ({ id: m.id, name: m.name, price: m.price })),
      };
    });

    if (body.fulfilmentType === "DELIVERY") {
      total += 2.5;
    }

    total = Number(total.toFixed(2));
    const vatAmount = Number((total * 0.2).toFixed(2));
    const subtotal = Number((total - vatAmount).toFixed(2));
    const orderNumber = `WEB-${Math.floor(1000 + Math.random() * 9000)}`;

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          organisationId: org.id,
          locationId: body.locationId,
          orderNumber,
          channel: "ONLINE",
          status: "PENDING",
          guestName: body.guestName,
          notes: body.notes ?? null,
          fulfilmentType: body.fulfilmentType,
          scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : null,
          deliveryAddress: body.deliveryAddress ?? null,
          subtotal,
          vatAmount,
          total,
          items: { create: lines },
        },
        include: { items: true },
      });

      await tx.payment.create({
        data: {
          organisationId: org.id,
          locationId: body.locationId,
          orderId: created.id,
          amount: total,
          method: "ONLINE",
          status: "PAID",
          reference: `WEB-PAY-${orderNumber}`,
        },
      });

      return created;
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
