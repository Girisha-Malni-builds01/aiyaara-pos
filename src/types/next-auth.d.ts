import type { DefaultSession } from "next-auth";
import type { AppRole } from "@/modules/auth/rbac";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: AppRole;
      organisationId: string;
      organisationName: string;
      locationId: string;
      locationName: string;
    } & DefaultSession["user"];
  }
}
