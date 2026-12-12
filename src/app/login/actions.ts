"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  clearSessionCookie,
  requireSession,
  setSessionCookie,
} from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import {
  checkLoginAllowed,
  getClientIp,
  recordLoginFailure,
  recordLoginSuccess,
} from "@/lib/rate-limit";
import { sanitizeNextPath } from "@/lib/redirect";

export interface LoginActionState {
  error: string | null;
}

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const ip = getClientIp(await headers());

  if (!checkLoginAllowed(ip)) {
    return { error: "Terlalu banyak percobaan, coba lagi nanti" };
  }

  const rawPassword = formData.get("password");
  const password = typeof rawPassword === "string" ? rawPassword : "";
  const rawNext = formData.get("next");
  const nextPath = sanitizeNextPath(
    typeof rawNext === "string" ? rawNext : undefined,
  );

  const storedHash = process.env.AUTH_PASSWORD_HASH ?? "";
  const valid = await verifyPassword(password, storedHash);

  if (!valid) {
    recordLoginFailure(ip);
    return { error: "Password salah" };
  }

  recordLoginSuccess(ip);
  await setSessionCookie();
  redirect(nextPath);
}

export async function logoutAction(): Promise<never> {
  await requireSession();
  await clearSessionCookie();
  redirect("/login");
}
