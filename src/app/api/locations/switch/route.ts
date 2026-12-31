import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { LOCATION_COOKIE, requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";

const switchSchema = z.object({ locationId: z.string().min(1) });

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("dashboard:view");
    const { locationId } = switchSchema.parse(await req.json());

    const loc = await prisma.location.findFirst({
      where: {
        id: locationId,
        organisationId: ctx.organisationId,
        isActive: true,
      },
    });

    if (!loc) {
      return NextResponse.json({ error: "Location not found" }, { status: 404 });
    }

    const cookieStore = await cookies();
    cookieStore.set(LOCATION_COOKIE, loc.id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return NextResponse.json({ locationId: loc.id, locationName: loc.name });
  } catch (err) {
    return handleApiError(err);
  }
}
