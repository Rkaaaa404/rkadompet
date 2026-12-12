import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import {
  createSessionToken,
  getSessionSecret,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  verifySessionToken,
} from "./session";

export { SESSION_COOKIE };

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
    secure: process.env.NODE_ENV === "production",
  };
}

function readCookieFromHeader(
  cookieHeader: string | null,
  name: string,
): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }
  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex === -1) {
      continue;
    }
    const key = part.slice(0, eqIndex).trim();
    if (key === name) {
      const raw = part.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  return undefined;
}

export async function isAuthenticatedRequest(
  req: NextRequest | Request,
): Promise<boolean> {
  const token =
    "cookies" in req && typeof req.cookies?.get === "function"
      ? req.cookies.get(SESSION_COOKIE)?.value
      : readCookieFromHeader(req.headers.get("cookie"), SESSION_COOKIE);

  if (!token) {
    return false;
  }

  return verifySessionToken(token, getSessionSecret());
}

export async function requireSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) {
    redirect("/login");
  }

  // Token expiry reads the clock; io() keeps that read at request time
  // (Cache Components would otherwise flag Date.now() during prerendering).
  await io();
  const valid = await verifySessionToken(token, getSessionSecret());
  if (!valid) {
    redirect("/login");
  }
}

export async function setSessionCookie(): Promise<void> {
  const token = await createSessionToken(getSessionSecret());
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, cookieOptions(SESSION_TTL_SECONDS));
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", cookieOptions(0));
}
