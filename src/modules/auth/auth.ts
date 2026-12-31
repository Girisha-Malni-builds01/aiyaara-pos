import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { authConfig } from "./auth.config";
import { hasPermission, type AppRole, type Permission } from "./rbac";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email.toLowerCase().trim() },
          include: {
            organisation: true,
            location: true,
          },
        });

        if (!user || !user.isActive) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        let defaultLocation = user.location;
        if (!defaultLocation) {
          defaultLocation = await prisma.location.findFirst({
            where: { organisationId: user.organisationId, isActive: true },
            orderBy: { isPrimary: "desc" },
          });
        }

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.roleName as AppRole,
          organisationId: user.organisationId,
          organisationName: user.organisation.name,
          locationId: defaultLocation?.id ?? "",
          locationName: defaultLocation?.name ?? "Main Location",
        };
      },
    }),
  ],
});

export interface SessionContext {
  userId: string;
  email: string;
  name: string;
  role: AppRole;
  organisationId: string;
  organisationName: string;
  locationId: string;
  locationName: string;
}

export const LOCATION_COOKIE = "aiyaara_location_id";

export async function getSessionContext(): Promise<SessionContext | null> {
  const session = await auth();
  if (!session?.user?.id || !session.user.organisationId) {
    return null;
  }

  let locationId = session.user.locationId;
  let locationName = session.user.locationName;

  try {
    const cookieStore = await cookies();
    const overrideId = cookieStore.get(LOCATION_COOKIE)?.value;
    if (overrideId && overrideId !== locationId) {
      const loc = await prisma.location.findFirst({
        where: {
          id: overrideId,
          organisationId: session.user.organisationId,
          isActive: true,
        },
        select: { id: true, name: true },
      });
      if (loc) {
        locationId = loc.id;
        locationName = loc.name;
      }
    }
  } catch {
    // cookies() may be unavailable in non-request contexts
  }

  return {
    userId: session.user.id,
    email: session.user.email ?? "",
    name: session.user.name ?? "User",
    role: session.user.role,
    organisationId: session.user.organisationId,
    organisationName: session.user.organisationName,
    locationId,
    locationName,
  };
}

export async function requireSessionContext(
  requiredPermission?: Permission
): Promise<SessionContext> {
  const ctx = await getSessionContext();
  if (!ctx) {
    throw new AuthError("Unauthorized", 401);
  }
  if (requiredPermission && !hasPermission(ctx.role, requiredPermission)) {
    throw new AuthError("Forbidden", 403);
  }
  return ctx;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
