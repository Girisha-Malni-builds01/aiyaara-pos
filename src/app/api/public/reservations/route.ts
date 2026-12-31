import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { handleApiError } from "@/lib/api/response";

const holdOrBookSchema = z.object({
  action: z.enum(["HOLD", "CONFIRM"]),
  slug: z.string().min(1),
  locationId: z.string().min(1),
  tableId: z.string().min(1),
  reservedAt: z.string().min(1),
  partySize: z.number().int().min(1).max(20),
  durationMins: z.number().int().min(30).max(240).default(90),
  bufferMins: z.number().int().min(0).max(60).default(15),
  holdToken: z.string().optional(),
  guestName: z.string().min(2).max(120).optional(),
  guestPhone: z.string().min(6).max(30).optional(),
  guestEmail: z.string().email().optional().or(z.literal("")),
  notes: z.string().max(300).optional(),
  payDeposit: z.boolean().optional(),
});

function intervalsOverlap(
  startA: Date,
  endA: Date,
  startB: Date,
  endB: Date
): boolean {
  return startA < endB && startB < endA;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const slug = url.searchParams.get("slug") || "crispy-dosa";
    const locationIdParam = url.searchParams.get("locationId");
    const dateStr = url.searchParams.get("date");
    const timeStr = url.searchParams.get("time") || "19:00";
    const partySize = Number(url.searchParams.get("partySize") || "2");

    const org = await prisma.organisation.findUnique({ where: { slug } });
    if (!org) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    const locations = await prisma.location.findMany({
      where: { organisationId: org.id, isActive: true },
      orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
    });
    const activeLoc =
      locations.find((l) => l.id === locationIdParam) ?? locations[0];
    if (!activeLoc) {
      return NextResponse.json({ error: "No active location" }, { status: 404 });
    }

    const targetDate = dateStr
      ? new Date(`${dateStr}T${timeStr}:00`)
      : new Date(Date.now() + 3600000);
    const targetEnd = new Date(targetDate.getTime() + (90 + 15) * 60000);

    const [floors, reservations] = await Promise.all([
      prisma.floor.findMany({
        where: { organisationId: org.id, locationId: activeLoc.id },
        include: { tables: { orderBy: { number: "asc" } } },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.reservation.findMany({
        where: {
          organisationId: org.id,
          locationId: activeLoc.id,
          status: { in: ["CONFIRMED", "SEATED"] },
          reservedAt: {
            gte: new Date(targetDate.getTime() - 4 * 3600000),
            lte: new Date(targetDate.getTime() + 4 * 3600000),
          },
        },
      }),
    ]);

    const now = new Date();
    const unavailableIds = new Set<string>();
    for (const r of reservations) {
      if (!r.tableId) continue;
      if (r.holdToken && r.holdExpiresAt && r.holdExpiresAt < now && r.guestName === "HOLD") {
        continue;
      }
      const rEnd = new Date(
        r.reservedAt.getTime() + (r.durationMins + r.bufferMins) * 60000
      );
      if (intervalsOverlap(targetDate, targetEnd, r.reservedAt, rEnd)) {
        unavailableIds.add(r.tableId);
      }
    }

    const floorsWithAvailability = floors.map((f) => ({
      ...f,
      tables: f.tables.map((t) => ({
        ...t,
        isAvailableForSlot:
          !unavailableIds.has(t.id) && t.capacity >= partySize,
        isBookedForSlot: unavailableIds.has(t.id),
      })),
    }));

    return NextResponse.json({
      organisation: { id: org.id, name: org.name, slug: org.slug },
      locations,
      activeLocation: activeLoc,
      floors: floorsWithAvailability,
      depositPerGuest: partySize >= 4 ? 10 : 0,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = holdOrBookSchema.parse(await req.json());
    const org = await prisma.organisation.findUnique({ where: { slug: body.slug } });
    if (!org) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    const table = await prisma.table.findFirst({
      where: {
        id: body.tableId,
        organisationId: org.id,
        locationId: body.locationId,
      },
    });
    if (!table) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const start = new Date(body.reservedAt);
    const end = new Date(
      start.getTime() + (body.durationMins + body.bufferMins) * 60000
    );
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      // Clean expired holds first
      await tx.reservation.deleteMany({
        where: {
          tableId: table.id,
          guestName: "HOLD",
          holdExpiresAt: { lt: now },
        },
      });

      const overlapping = await tx.reservation.findMany({
        where: {
          organisationId: org.id,
          locationId: body.locationId,
          tableId: table.id,
          status: { in: ["CONFIRMED", "SEATED"] },
          reservedAt: {
            gte: new Date(start.getTime() - 4 * 3600000),
            lte: new Date(start.getTime() + 4 * 3600000),
          },
        },
      });

      for (const existing of overlapping) {
        if (body.holdToken && existing.holdToken === body.holdToken) continue;
        const exEnd = new Date(
          existing.reservedAt.getTime() +
            (existing.durationMins + existing.bufferMins) * 60000
        );
        if (intervalsOverlap(start, end, existing.reservedAt, exEnd)) {
          return { conflict: true as const };
        }
      }

      if (body.action === "HOLD") {
        const token = `HLD-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const hold = await tx.reservation.create({
          data: {
            organisationId: org.id,
            locationId: body.locationId,
            tableId: table.id,
            guestName: "HOLD",
            guestPhone: "0000000000",
            partySize: body.partySize,
            reservedAt: start,
            durationMins: body.durationMins,
            bufferMins: body.bufferMins,
            status: "CONFIRMED",
            source: "ONLINE_HOLD",
            holdToken: token,
            holdExpiresAt: new Date(now.getTime() + 5 * 60000),
          },
        });
        return { conflict: false as const, hold };
      }

      // CONFIRM
      if (!body.guestName || !body.guestPhone) {
        throw new Error("Guest name and phone are required");
      }

      const depositAmount = body.partySize >= 4 ? body.partySize * 10 : 0;
      const depositStatus =
        depositAmount > 0 ? (body.payDeposit ? "PAID" : "REQUIRED") : "NONE";

      if (body.holdToken) {
        const existingHold = await tx.reservation.findFirst({
          where: { holdToken: body.holdToken, organisationId: org.id },
        });
        if (existingHold) {
          const confirmed = await tx.reservation.update({
            where: { id: existingHold.id },
            data: {
              guestName: body.guestName,
              guestPhone: body.guestPhone,
              guestEmail: body.guestEmail || null,
              notes: body.notes || null,
              source: "ONLINE",
              holdToken: null,
              holdExpiresAt: null,
              depositAmount,
              depositStatus,
            },
            include: { table: true },
          });
          return { conflict: false as const, reservation: confirmed };
        }
      }

      const created = await tx.reservation.create({
        data: {
          organisationId: org.id,
          locationId: body.locationId,
          tableId: table.id,
          guestName: body.guestName,
          guestPhone: body.guestPhone,
          guestEmail: body.guestEmail || null,
          partySize: body.partySize,
          reservedAt: start,
          durationMins: body.durationMins,
          bufferMins: body.bufferMins,
          status: "CONFIRMED",
          notes: body.notes || null,
          source: "ONLINE",
          depositAmount,
          depositStatus,
        },
        include: { table: true },
      });
      return { conflict: false as const, reservation: created };
    });

    if (result.conflict) {
      return NextResponse.json(
        { error: "That table was just reserved or held for this time window." },
        { status: 409 }
      );
    }

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
