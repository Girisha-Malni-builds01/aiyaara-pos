import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";

const allergenActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("VERIFY"),
    menuItemId: z.string().min(1),
  }),
  z.object({
    action: z.literal("TOGGLE"),
    menuItemId: z.string().min(1),
    allergenId: z.string().min(1),
    crossContamination: z.boolean().default(false),
  }),
]);

export async function GET() {
  try {
    const ctx = await requireSessionContext("allergens:read");
    const [allergens, items, auditLogs] = await Promise.all([
      prisma.allergen.findMany({
        where: { organisationId: ctx.organisationId },
        orderBy: { name: "asc" },
      }),
      prisma.menuItem.findMany({
        where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
        include: {
          category: { select: { name: true } },
          allergens: { include: { allergen: true } },
          recipes: {
            include: {
              ingredients: {
                include: { ingredient: { select: { name: true, allergenCodes: true } } },
              },
            },
          },
        },
        orderBy: { name: "asc" },
      }),
      prisma.auditLog.findMany({
        where: {
          organisationId: ctx.organisationId,
          entity: "MenuItemAllergen",
        },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

    return NextResponse.json({ allergens, items, auditLogs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("allergens:write");
    const body = allergenActionSchema.parse(await req.json());

    const item = await prisma.menuItem.findFirst({
      where: {
        id: body.menuItemId,
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
      },
    });
    if (!item) {
      return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
    }

    if (body.action === "VERIFY") {
      const updated = await prisma.menuItem.update({
        where: { id: item.id },
        data: {
          allergenVerified: true,
          allergenVerifiedBy: ctx.name,
          allergenVerifiedAt: new Date(),
        },
      });
      await prisma.auditLog.create({
        data: {
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
          userId: ctx.userId,
          action: "ALLERGEN_VERIFIED",
          entity: "MenuItemAllergen",
          entityId: item.id,
          metadata: { itemName: item.name, verifiedBy: ctx.name },
        },
      });
      return NextResponse.json({ item: updated });
    }

    const existing = await prisma.menuItemAllergen.findUnique({
      where: {
        menuItemId_allergenId: {
          menuItemId: item.id,
          allergenId: body.allergenId,
        },
      },
    });

    if (existing) {
      await prisma.menuItemAllergen.delete({ where: { id: existing.id } });
    } else {
      await prisma.menuItemAllergen.create({
        data: {
          menuItemId: item.id,
          allergenId: body.allergenId,
          crossContamination: body.crossContamination,
          severity: body.crossContamination ? "MAY_CONTAIN" : "CONTAINS",
        },
      });
    }

    // Any modification resets verified status until an authorized user confirms
    await prisma.menuItem.update({
      where: { id: item.id },
      data: {
        allergenVerified: false,
        allergenVerifiedBy: null,
        allergenVerifiedAt: null,
      },
    });

    await prisma.auditLog.create({
      data: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        userId: ctx.userId,
        action: existing ? "ALLERGEN_REMOVED" : "ALLERGEN_ADDED",
        entity: "MenuItemAllergen",
        entityId: item.id,
        metadata: { itemName: item.name, allergenId: body.allergenId },
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
