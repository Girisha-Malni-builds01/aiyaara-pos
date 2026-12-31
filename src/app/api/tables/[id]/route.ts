import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";
import { updateTableSchema } from "@/lib/validations";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireSessionContext("tables:write");
    const { id } = await params;
    const body = updateTableSchema.parse(await req.json());

    const existing = await prisma.table.findFirst({
      where: {
        id,
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const table = await prisma.table.update({
      where: { id: existing.id },
      data: body,
    });

    return NextResponse.json({ table });
  } catch (err) {
    return handleApiError(err);
  }
}
