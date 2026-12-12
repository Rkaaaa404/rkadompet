import crypto from "node:crypto";
import { db } from "@/db";
import { createTelegramApi } from "@/lib/telegram/api";
import { handleUpdate, type TelegramUpdate } from "@/lib/telegram/handler";

function safeEqual(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  if (!a || !b) {
    return false;
  }
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseAllowedUserId(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function POST(request: Request): Promise<Response> {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const providedSecret = request.headers.get("x-telegram-bot-api-secret-token");

  if (!expectedSecret || !safeEqual(providedSecret, expectedSecret)) {
    return new Response(null, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return new Response(null, { status: 200 });
  }

  const allowedUserId = parseAllowedUserId(
    process.env.TELEGRAM_ALLOWED_USER_ID,
  );
  if (allowedUserId === null) {
    return new Response(null, { status: 200 });
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return new Response(null, { status: 200 });
  }

  try {
    await handleUpdate(payload as TelegramUpdate, {
      db,
      api: createTelegramApi(),
      allowedUserId,
      now: () => new Date(),
    });
  } catch (err) {
    console.error(
      "Telegram webhook handler error:",
      err instanceof Error ? err.message : "unknown error",
    );
  }

  return new Response(null, { status: 200 });
}
