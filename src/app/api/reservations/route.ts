import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";
import { createReservationSchema, updateReservationSchema } from "@/lib/validations";

export async function GET() {
  try {
    const ctx = await requireSessionContext("reservations:read");
    const reservations = await prisma.reservation.findMany({
      where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
      include: { table: { select: { id: true, number: true, capacity: true } } },
      orderBy: { reservedAt: "asc" },
    });
    return NextResponse.json({ reservations });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("reservations:write");
    const body = createReservationSchema.parse(await req.json());

    const reservation = await prisma.reservation.create({
      data: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        guestName: body.guestName,
        guestPhone: body.guestPhone,
        guestEmail: body.guestEmail || null,
        partySize: body.partySize,
        reservedAt: new Date(body.reservedAt),
        tableId: body.tableId || null,
        notes: body.notes || null,
        source: body.source,
      },
      include: { table: true },
    });

    return NextResponse.json({ reservation }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireSessionContext("reservations:write");
    const body = updateReservationSchema.parse(await req.json());

    const existing = await prisma.reservation.findFirst({
      where: {
        id: body.id,
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Reservation not found" }, { status: 404 });
    }

    const reservation = await prisma.reservation.update({
      where: { id: existing.id },
      data: { status: body.status },
      include: { table: true },
    });

    if (existing.tableId && body.status === "SEATED") {
      await prisma.table.updateMany({
        where: { id: existing.tableId, organisationId: ctx.organisationId },
        data: { status: "OCCUPIED" },
      });
    }

    return NextResponse.json({ reservation });
  } catch (err) {
    return handleApiError(err);
  }
}
