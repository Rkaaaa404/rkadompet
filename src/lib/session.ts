export const SESSION_COOKIE = "dompet_session";
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
export const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;
const MIN_SECRET_LENGTH = 32;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

interface SessionPayload {
  v: 1;
  exp: number;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  assertValidSecret(secret);
  return secret;
}

function assertValidSecret(secret: unknown): asserts secret is string {
  if (typeof secret !== "string" || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `SESSION_SECRET must be set and at least ${MIN_SECRET_LENGTH} characters long.`,
    );
  }
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(encoded: string): Uint8Array | null {
  if (!encoded || !BASE64URL_PATTERN.test(encoded)) {
    return null;
  }
  const remainder = encoded.length % 4;
  if (remainder === 1) {
    return null;
  }
  const padded =
    remainder === 0
      ? encoded
      : encoded + "=".repeat(4 - remainder);
  const base64 = padded.replace(/-/g, "+").replace(/_/g, "/");
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    // Reject non-canonical trailing bits so any single character change fails.
    if (encodeBase64Url(bytes) !== encoded) {
      return null;
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function createSessionToken(
  secret: string,
  now = Date.now(),
): Promise<string> {
  assertValidSecret(secret);

  const payload: SessionPayload = {
    v: 1,
    exp: now + SESSION_TTL_MS,
  };
  const payloadSegment = encodeBase64Url(
    textEncoder.encode(JSON.stringify(payload)),
  );
  const key = await importHmacKey(secret);
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(payloadSegment),
  );
  const signatureSegment = encodeBase64Url(new Uint8Array(signatureBuffer));
  return `${payloadSegment}.${signatureSegment}`;
}

export async function verifySessionToken(
  token: string,
  secret: string,
  now = Date.now(),
): Promise<boolean> {
  assertValidSecret(secret);

  if (typeof token !== "string") {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return false;
  }

  const [payloadSegment, signatureSegment] = parts;
  const payloadBytes = decodeBase64Url(payloadSegment);
  const signatureBytes = decodeBase64Url(signatureSegment);
  if (!payloadBytes || !signatureBytes || signatureBytes.length !== 32) {
    return false;
  }

  try {
    const key = await importHmacKey(secret);
    const validSignature = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes as BufferSource,
      textEncoder.encode(payloadSegment),
    );
    if (!validSignature) {
      return false;
    }

    const parsed: unknown = JSON.parse(textDecoder.decode(payloadBytes));
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return false;
    }

    const { v, exp } = parsed as Partial<SessionPayload>;
    if (v !== 1 || typeof exp !== "number" || !Number.isFinite(exp)) {
      return false;
    }

    return exp > now;
  } catch {
    return false;
  }
}
