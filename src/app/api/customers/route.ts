import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";

const createCustomerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().max(30).optional(),
  dietaryNotes: z.string().max(300).optional(),
  birthday: z.string().optional().nullable(),
  marketingConsent: z.boolean().default(false),
});

export async function GET() {
  try {
    const ctx = await requireSessionContext("customers:read");
    const customers = await prisma.customer.findMany({
      where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
      include: {
        orders: {
          orderBy: { createdAt: "desc" },
          take: 5,
          select: { id: true, orderNumber: true, total: true, status: true, createdAt: true },
        },
        reservations: {
          orderBy: { reservedAt: "desc" },
          take: 5,
          select: { id: true, partySize: true, reservedAt: true, status: true },
        },
        loyaltyVouchers: {
          orderBy: { createdAt: "desc" },
        },
        referralsSent: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { totalSpent: "desc" },
    });
    return NextResponse.json({ customers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("customers:write");
    const body = createCustomerSchema.parse(await req.json());

    const customer = await prisma.customer.create({
      data: {
        organisationId: ctx.organisationId,
        locationId: ctx.locationId,
        name: body.name,
        email: body.email || null,
        phone: body.phone || null,
        dietaryNotes: body.dietaryNotes || null,
        birthday: body.birthday ? new Date(body.birthday) : null,
        marketingConsent: body.marketingConsent,
        referralCode: `${body.name.split(" ")[0].toUpperCase().slice(0, 6)}-${Math.floor(100 + Math.random() * 900)}`,
      },
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
