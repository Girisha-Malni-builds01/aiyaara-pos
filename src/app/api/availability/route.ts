import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";

const patchSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("MENU_ITEM"),
    id: z.string().min(1),
    isAvailable: z.boolean(),
    unavailableUntil: z.string().nullable().optional(),
  }),
  z.object({
    kind: z.literal("INGREDIENT"),
    id: z.string().min(1),
    isAvailable: z.boolean(),
  }),
]);

export async function GET() {
  try {
    const ctx = await requireSessionContext("menu:read");
    const [items, ingredients] = await Promise.all([
      prisma.menuItem.findMany({
        where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
        include: { category: { select: { name: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.ingredient.findMany({
        where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
        include: {
          recipeIngredients: {
            include: {
              recipe: {
                include: { menuItem: { select: { id: true, name: true } } },
              },
            },
          },
        },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({ items, ingredients });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireSessionContext("availability:write");
    const body = patchSchema.parse(await req.json());

    if (body.kind === "MENU_ITEM") {
      await prisma.menuItem.updateMany({
        where: {
          id: body.id,
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
        },
        data: {
          isAvailable: body.isAvailable,
          unavailableUntil: body.unavailableUntil
            ? new Date(body.unavailableUntil)
            : null,
        },
      });
      return NextResponse.json({ ok: true });
    }

    await prisma.ingredient.updateMany({
      where: {
        id: body.id,
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
      },
      data: { isAvailable: body.isAvailable },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
