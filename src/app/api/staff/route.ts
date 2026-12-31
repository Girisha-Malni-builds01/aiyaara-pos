import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { requireSessionContext } from "@/modules/auth/auth";
import { handleApiError } from "@/lib/api/response";
import { createStaffSchema, updateStaffSchema } from "@/lib/validations";

export async function GET() {
  try {
    const ctx = await requireSessionContext("settings:staff");
    const users = await prisma.user.findMany({
      where: { organisationId: ctx.organisationId },
      select: {
        id: true,
        name: true,
        email: true,
        roleName: true,
        phone: true,
        isActive: true,
        lastLoginAt: true,
        location: { select: { id: true, name: true } },
      },
      orderBy: [{ roleName: "asc" }, { name: "asc" }],
    });
    return NextResponse.json({ staff: users });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSessionContext("settings:staff");
    const body = createStaffSchema.parse(await req.json());

    const role = await prisma.role.findFirst({
      where: { organisationId: ctx.organisationId, name: body.roleName },
    });
    if (!role) {
      return NextResponse.json({ error: "Role not found" }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: {
        organisationId: ctx.organisationId,
        locationId: body.locationId || ctx.locationId,
        roleId: role.id,
        roleName: body.roleName,
        name: body.name,
        email: body.email.toLowerCase().trim(),
        passwordHash,
        phone: body.phone || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        roleName: true,
        isActive: true,
        location: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireSessionContext("settings:staff");
    const body = updateStaffSchema.parse(await req.json());

    const target = await prisma.user.findFirst({
      where: { id: body.userId, organisationId: ctx.organisationId },
    });
    if (!target) {
      return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
    }

    let roleId = target.roleId;
    if (body.roleName) {
      const role = await prisma.role.findFirst({
        where: { organisationId: ctx.organisationId, name: body.roleName },
      });
      if (role) roleId = role.id;
    }

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: {
        ...(body.roleName ? { roleName: body.roleName, roleId } : {}),
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        roleName: true,
        isActive: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
