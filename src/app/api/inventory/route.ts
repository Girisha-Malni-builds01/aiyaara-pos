import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";
import { createInventoryMovementSchema } from "@/lib/validations";

export async function GET() {
  try {
    const ctx = await requireSessionContext("inventory:read");
    const [ingredients, movements] = await Promise.all([
      prisma.ingredient.findMany({
        where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
        include: { supplier: { select: { id: true, name: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.inventoryMovement.findMany({
        where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
        include: { ingredient: { select: { name: true, unit: true } } },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    return NextResponse.json({ ingredients, movements });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("inventory:write");
    const body = createInventoryMovementSchema.parse(await req.json());

    const ingredient = await prisma.ingredient.findFirst({
      where: {
        id: body.ingredientId,
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
      },
    });
    if (!ingredient) {
      return NextResponse.json({ error: "Ingredient not found" }, { status: 404 });
    }

    const delta =
      body.type === "USAGE" || body.type === "WASTE"
        ? -Math.abs(body.quantity)
        : Math.abs(body.quantity);

    const [updatedIngredient, movement] = await prisma.$transaction([
      prisma.ingredient.update({
        where: { id: ingredient.id },
        data: {
          currentStock: Math.max(0, Number((ingredient.currentStock + delta).toFixed(2))),
        },
      }),
      prisma.inventoryMovement.create({
        data: {
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
          ingredientId: ingredient.id,
          userId: ctx.userId,
          type: body.type,
          quantity: delta,
          reason: body.reason ?? null,
        },
      }),
    ]);

    return NextResponse.json({ ingredient: updatedIngredient, movement }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
