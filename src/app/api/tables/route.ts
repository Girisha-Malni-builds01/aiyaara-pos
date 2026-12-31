import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";

export async function GET() {
  try {
    const ctx = await requireSessionContext("tables:read");
    const floors = await prisma.floor.findMany({
      where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
      include: {
        tables: {
          orderBy: { number: "asc" },
        },
      },
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json({ floors });
  } catch (err) {
    return handleApiError(err);
  }
}
