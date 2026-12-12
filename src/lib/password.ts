import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      KEY_LENGTH,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, derivedKey) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(derivedKey);
      },
    );
  });
}

function decodeStrictBase64(value: string): Buffer | null {
  if (!value || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    return null;
  }
  const buf = Buffer.from(value, "base64");
  if (buf.toString("base64") !== value) {
    return null;
  }
  return buf;
}

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const derivedKey = await scryptAsync(pw, salt);
  return `scrypt:${salt.toString("base64")}:${derivedKey.toString("base64")}`;
}

export async function verifyPassword(
  pw: string,
  stored: string,
): Promise<boolean> {
  try {
    if (typeof pw !== "string" || typeof stored !== "string") {
      return false;
    }

    const parts = stored.split(":");
    if (parts.length !== 3) {
      return false;
    }

    const [algorithm, saltBase64, hashBase64] = parts;
    if (algorithm !== "scrypt") {
      return false;
    }

    const salt = decodeStrictBase64(saltBase64);
    const expectedHash = decodeStrictBase64(hashBase64);
    if (!salt || !expectedHash) {
      return false;
    }

    if (salt.length !== SALT_LENGTH || expectedHash.length !== KEY_LENGTH) {
      return false;
    }

    const derivedKey = await scryptAsync(pw, salt);
    if (derivedKey.length !== expectedHash.length) {
      return false;
    }

    return timingSafeEqual(derivedKey, expectedHash);
  } catch {
    return false;
  }
}
