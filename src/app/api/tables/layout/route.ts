import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";

const tablePatchSchema = z.object({
  id: z.string().min(1),
  posX: z.number().int().min(0).max(1200),
  posY: z.number().int().min(0).max(800),
  width: z.number().int().min(40).max(320),
  height: z.number().int().min(40).max(320),
  rotation: z.number().int().min(0).max(359),
  shape: z.enum(["ROUND", "SQUARE", "RECT", "BOOTH", "BAR"]),
  capacity: z.number().int().min(1).max(20),
  mergedGroupId: z.string().nullable().optional(),
});

const layoutSchema = z.object({
  tables: z.array(tablePatchSchema).optional(),
  newFloorName: z.string().min(2).max(60).optional(),
  newTable: z
    .object({
      floorId: z.string().min(1),
      number: z.string().min(1).max(12),
      capacity: z.number().int().min(1).max(20),
      shape: z.enum(["ROUND", "SQUARE", "RECT", "BOOTH", "BAR"]),
    })
    .optional(),
});

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("tables:write");
    const body = layoutSchema.parse(await req.json());

    if (body.newFloorName) {
      const floor = await prisma.floor.create({
        data: {
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
          name: body.newFloorName,
          sortOrder: 10,
        },
      });
      return NextResponse.json({ floor }, { status: 201 });
    }

    if (body.newTable) {
      const table = await prisma.table.create({
        data: {
          organisationId: ctx.organisationId,
          locationId: ctx.locationId,
          floorId: body.newTable.floorId,
          number: body.newTable.number.toUpperCase(),
          name: `Table ${body.newTable.number.toUpperCase()}`,
          capacity: body.newTable.capacity,
          shape: body.newTable.shape,
          posX: 60,
          posY: 60,
          width: body.newTable.shape === "BOOTH" ? 140 : body.newTable.shape === "BAR" ? 110 : 88,
          height: body.newTable.shape === "BAR" ? 56 : 88,
        },
      });
      return NextResponse.json({ table }, { status: 201 });
    }

    if (body.tables && body.tables.length > 0) {
      await prisma.$transaction(
        body.tables.map((t) =>
          prisma.table.updateMany({
            where: {
              id: t.id,
              organisationId: ctx.organisationId,
              locationId: ctx.locationId,
            },
            data: {
              posX: t.posX,
              posY: t.posY,
              width: t.width,
              height: t.height,
              rotation: t.rotation,
              shape: t.shape,
              capacity: t.capacity,
              mergedGroupId: t.mergedGroupId ?? null,
            },
          })
        )
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
