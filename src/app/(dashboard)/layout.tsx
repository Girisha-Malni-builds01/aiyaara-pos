import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getSessionContext } from "@/modules/auth/auth";
import { AppShell } from "@/components/layout/AppShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getSessionContext();
  if (!ctx) {
    redirect("/login");
  }

  const locations = await prisma.location.findMany({
    where: { organisationId: ctx.organisationId, isActive: true },
    select: { id: true, name: true },
    orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
  });

  return (
    <AppShell
      user={{
        name: ctx.name,
        email: ctx.email,
        role: ctx.role,
        organisationName: ctx.organisationName,
        locationId: ctx.locationId,
        locationName: ctx.locationName,
      }}
      locations={locations}
    >
      {children}
    </AppShell>
  );
}
