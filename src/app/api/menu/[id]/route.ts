import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";
import { updateMenuItemSchema } from "@/lib/validations";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireSessionContext("availability:write");
    const { id } = await params;
    const body = updateMenuItemSchema.parse(await req.json());

    const existing = await prisma.menuItem.findFirst({
      where: {
        id,
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
    }

    const item = await prisma.menuItem.update({
      where: { id: existing.id },
      data: body,
      include: { category: true },
    });

    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireSessionContext("menu:write");
    const { id } = await params;

    const deleted = await prisma.menuItem.deleteMany({
      where: {
        id,
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
      },
    });

    if (deleted.count === 0) {
      return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
