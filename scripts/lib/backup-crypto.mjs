import crypto from "node:crypto";

export const BACKUP_MAGIC = Buffer.from("DOMPETBK1", "ascii");
export const SALT_LENGTH = 16;
export const IV_LENGTH = 12;
export const AUTH_TAG_LENGTH = 16;
export const KEY_LENGTH = 32;
export const MIN_PASSPHRASE_LENGTH = 16;

export const SCRYPT_PARAMS = {
  N: 1 << 15, // 32768
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
};

const HEADER_LENGTH =
  BACKUP_MAGIC.length + SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH;

function deriveKey(passphrase, salt) {
  return crypto.scryptSync(passphrase, salt, KEY_LENGTH, SCRYPT_PARAMS);
}

/**
 * Encrypt plaintext bytes using AES-256-GCM with a scrypt-derived key.
 * Output format: magic (9) | salt (16) | iv (12) | authTag (16) | ciphertext.
 *
 * @param {Buffer | Uint8Array} plaintext
 * @param {string} passphrase
 * @returns {Buffer}
 */
export function encryptBuffer(plaintext, passphrase) {
  if (typeof passphrase !== "string" || passphrase.length === 0) {
    throw new Error("Backup passphrase must be a non-empty string.");
  }

  const input = Buffer.isBuffer(plaintext) ? plaintext : Buffer.from(plaintext);
  const salt = crypto.randomBytes(SALT_LENGTH);
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = deriveKey(passphrase, salt);

  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(input), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([BACKUP_MAGIC, salt, iv, authTag, ciphertext]);
}

/**
 * Decrypt a DOMPETBK1 encrypted backup buffer.
 *
 * @param {Buffer | Uint8Array} encrypted
 * @param {string} passphrase
 * @returns {Buffer}
 */
export function decryptBuffer(encrypted, passphrase) {
  if (typeof passphrase !== "string" || passphrase.length === 0) {
    throw new Error("Backup passphrase must be a non-empty string.");
  }

  const data = Buffer.isBuffer(encrypted) ? encrypted : Buffer.from(encrypted);
  if (data.length < HEADER_LENGTH) {
    throw new Error("Invalid backup file: file is too short.");
  }

  const magic = data.subarray(0, BACKUP_MAGIC.length);
  if (!magic.equals(BACKUP_MAGIC)) {
    throw new Error("Invalid backup file: unrecognized magic header.");
  }

  let offset = BACKUP_MAGIC.length;
  const salt = data.subarray(offset, offset + SALT_LENGTH);
  offset += SALT_LENGTH;
  const iv = data.subarray(offset, offset + IV_LENGTH);
  offset += IV_LENGTH;
  const authTag = data.subarray(offset, offset + AUTH_TAG_LENGTH);
  offset += AUTH_TAG_LENGTH;
  const ciphertext = data.subarray(offset);

  const key = deriveKey(passphrase, salt);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);

  try {
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new Error(
      "Backup decryption failed: wrong passphrase or corrupted file.",
    );
  }
}
