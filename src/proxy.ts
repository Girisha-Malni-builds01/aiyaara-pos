import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/modules/auth/auth.config";
import { canAccessRoute, type AppRole } from "@/modules/auth/rbac";

const { auth } = NextAuth(authConfig);

const PUBLIC_PATHS = ["/", "/login", "/forgot-password", "/reset-password", "/api/health", "/manifest.webmanifest", "/sw.js"];

export const proxy = auth((req) => {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/icons") ||
    pathname.endsWith(".svg") ||
    pathname.endsWith(".png") ||
    pathname.endsWith(".ico")
  ) {
    return NextResponse.next();
  }

  const isPublic =
    PUBLIC_PATHS.some((p) => pathname === p) ||
    pathname.startsWith("/book/") ||
    pathname.startsWith("/order/") ||
    pathname.startsWith("/api/public/");
  const session = req.auth;

  if (!session?.user) {
    if (isPublic) return NextResponse.next();
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  const role = session.user.role as AppRole;
  if (!canAccessRoute(role, pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/dashboard?denied=1", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
