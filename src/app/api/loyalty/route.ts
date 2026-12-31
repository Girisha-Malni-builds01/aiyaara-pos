import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";

const updateConfigSchema = z.object({
  pointsPerPound: z.number().min(0.5).max(20),
  rewardThreshold: z.number().int().min(10).max(5000),
  rewardValueGbp: z.number().min(1).max(100),
  birthdayBonusPts: z.number().int().min(0).max(1000),
  referralBonusPts: z.number().int().min(0).max(1000),
  isActive: z.boolean(),
});

const voucherActionSchema = z.object({
  customerId: z.string().min(1),
  title: z.string().min(2).max(120),
  discountGbp: z.number().min(1).max(100),
  pointsCost: z.number().int().min(0).max(5000),
});

export async function GET() {
  try {
    const ctx = await requireSessionContext("customers:read");
    const [config, customers, vouchers, referrals] = await Promise.all([
      prisma.loyaltyConfig.findUnique({
        where: { organisationId: ctx.organisationId },
      }),
      prisma.customer.findMany({
        where: { organisationId: ctx.organisationId, locationId: ctx.locationId },
        orderBy: { loyaltyPoints: "desc" },
      }),
      prisma.loyaltyVoucher.findMany({
        where: { organisationId: ctx.organisationId },
        include: { customer: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.referralRecord.findMany({
        where: { organisationId: ctx.organisationId },
        include: { referrer: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      config: config ?? {
        pointsPerPound: 1,
        rewardThreshold: 100,
        rewardValueGbp: 5,
        birthdayBonusPts: 50,
        referralBonusPts: 50,
        isActive: true,
      },
      customers,
      vouchers,
      referrals,
      canConfigure: ctx.role === "OWNER" || ctx.role === "MANAGER",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireSessionContext("customers:write");
    const body = updateConfigSchema.parse(await req.json());

    const config = await prisma.loyaltyConfig.upsert({
      where: { organisationId: ctx.organisationId },
      update: body,
      create: {
        organisationId: ctx.organisationId,
        ...body,
      },
    });

    return NextResponse.json({ config });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("customers:write");
    const body = voucherActionSchema.parse(await req.json());

    const customer = await prisma.customer.findFirst({
      where: { id: body.customerId, organisationId: ctx.organisationId },
    });
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    if (customer.loyaltyPoints < body.pointsCost) {
      return NextResponse.json(
        { error: "Insufficient loyalty points" },
        { status: 400 }
      );
    }

    const code = `LYL-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const [voucher] = await prisma.$transaction([
      prisma.loyaltyVoucher.create({
        data: {
          organisationId: ctx.organisationId,
          customerId: customer.id,
          code,
          title: body.title,
          discountGbp: body.discountGbp,
          pointsCost: body.pointsCost,
        },
      }),
      prisma.customer.update({
        where: { id: customer.id },
        data: { loyaltyPoints: customer.loyaltyPoints - body.pointsCost },
      }),
    ]);

    return NextResponse.json({ voucher }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
