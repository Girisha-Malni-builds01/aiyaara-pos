import type { NextAuthConfig } from "next-auth";
import type { AppRole } from "./rbac";

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = (user as { role: AppRole }).role;
        token.organisationId = (user as { organisationId: string }).organisationId;
        token.organisationName = (user as { organisationName: string }).organisationName;
        token.locationId = (user as { locationId: string }).locationId;
        token.locationName = (user as { locationName: string }).locationName;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as AppRole;
        session.user.organisationId = token.organisationId as string;
        session.user.organisationName = token.organisationName as string;
        session.user.locationId = token.locationId as string;
        session.user.locationName = token.locationName as string;
      }
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
