import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";
import { updateRestaurantSchema } from "@/lib/validations";

export async function GET() {
  try {
    const ctx = await requireSessionContext("settings:profile");
    const restaurant = await prisma.restaurant.findFirst({
      where: { organisationId: ctx.organisationId },
    });
    return NextResponse.json({ restaurant });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireSessionContext("settings:profile");
    const body = updateRestaurantSchema.parse(await req.json());

    const existing = await prisma.restaurant.findFirst({
      where: { organisationId: ctx.organisationId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    const restaurant = await prisma.restaurant.update({
      where: { id: existing.id },
      data: {
        name: body.name,
        restaurantType: body.restaurantType,
        email: body.email,
        phone: body.phone,
        addressLine1: body.addressLine1,
        city: body.city,
        postcode: body.postcode,
        vatEnabled: body.vatEnabled,
        vatNumber: body.vatNumber ?? null,
        vatRate: body.vatRate,
      },
    });

    return NextResponse.json({ restaurant });
  } catch (err) {
    return handleApiError(err);
  }
}
