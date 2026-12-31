import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";
import { createLocationSchema } from "@/lib/validations";

export async function GET() {
  try {
    const ctx = await requireSessionContext("dashboard:view");
    const locations = await prisma.location.findMany({
      where: { organisationId: ctx.organisationId },
      orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
    });
    return NextResponse.json({ locations, activeLocationId: ctx.locationId });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("settings:locations");
    const body = createLocationSchema.parse(await req.json());

    const restaurant = await prisma.restaurant.findFirst({
      where: { organisationId: ctx.organisationId },
    });
    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    const location = await prisma.location.create({
      data: {
        organisationId: ctx.organisationId,
        restaurantId: restaurant.id,
        name: body.name,
        code: body.code.toUpperCase(),
        addressLine1: body.addressLine1,
        city: body.city,
        postcode: body.postcode,
        phone: body.phone,
        email: body.email || null,
      },
    });

    return NextResponse.json({ location }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
