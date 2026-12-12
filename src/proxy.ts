import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { sanitizeNextPath } from "@/lib/redirect";
import {
  getSessionSecret,
  SESSION_COOKIE,
  verifySessionToken,
} from "@/lib/session";

const PUBLIC_EXACT_PATHS = new Set([
  "/login",
  "/api/health",
  "/api/telegram",
  "/favicon.ico",
  "/manifest.webmanifest",
]);

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT_PATHS.has(pathname)) {
    return true;
  }
  if (pathname.startsWith("/_next/") || pathname.startsWith("/icons/")) {
    return true;
  }
  return false;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const isAuthenticated = token
    ? await verifySessionToken(token, getSessionSecret())
    : false;

  if (isAuthenticated) {
    return NextResponse.next();
  }

  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const nextPath = sanitizeNextPath(`${pathname}${search}`);
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", nextPath);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/((?!_next/|favicon\\.ico$|manifest\\.webmanifest$|icons/).*)",
  ],
};
