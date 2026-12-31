import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";
import { createMenuItemSchema } from "@/lib/validations";

export async function GET() {
  try {
    const ctx = await requireSessionContext("menu:read");
    const [categories, items, allergens] = await Promise.all([
      prisma.menuCategory.findMany({
        where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.menuItem.findMany({
        where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
        include: {
          category: { select: { id: true, name: true } },
          allergens: { include: { allergen: true } },
          modifiers: true,
        },
        orderBy: { name: "asc" },
      }),
      prisma.allergen.findMany({
        where: { organisationId: ctx.organisationId },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({ categories, items, allergens });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("menu:write");
    const body = createMenuItemSchema.parse(await req.json());

    const category = await prisma.menuCategory.findFirst({
      where: {
        id: body.categoryId,
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
      },
    });
    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const item = await prisma.menuItem.create({
      data: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        categoryId: body.categoryId,
        name: body.name,
        description: body.description ?? null,
        price: body.price,
        costPrice: body.costPrice,
        prepTimeMins: body.prepTimeMins,
        isVegetarian: body.isVegetarian,
        isVegan: body.isVegan,
      },
      include: { category: true },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
