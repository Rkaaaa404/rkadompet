import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import Database from "better-sqlite3";
import { encryptBuffer, MIN_PASSPHRASE_LENGTH } from "./lib/backup-crypto.mjs";

export function formatJakartaTimestamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}${map.month}${map.day}-${hour}${map.minute}`;
}

export function pruneBackups(backupDir, keepCount = 14) {
  const keep = Number.isInteger(keepCount) && keepCount > 0 ? keepCount : 14;
  const entries = fs
    .readdirSync(backupDir)
    .filter((name) => name.endsWith(".enc"))
    .sort((a, b) => b.localeCompare(a));

  const toDelete = entries.slice(keep);
  for (const name of toDelete) {
    fs.rmSync(path.join(backupDir, name), { force: true });
  }
  return toDelete;
}

async function sendTelegramDocument({
  token,
  chatId,
  fileName,
  content,
  caption,
}) {
  const form = new FormData();
  form.append("chat_id", chatId);
  form.append("caption", caption);
  form.append(
    "document",
    new Blob([content], { type: "application/octet-stream" }),
    fileName,
  );

  const res = await fetch(`https://api.telegram.org/bot${token}/sendDocument`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    return { ok: false, status: res.status };
  }

  const body = await res.json().catch(() => ({}));
  return { ok: body.ok === true, status: res.status };
}

export async function runBackup(options = {}) {
  const dbPath =
    options.dbPath ?? process.env.DATABASE_PATH ?? "./data/dompet.db";
  const backupDir =
    options.backupDir ?? process.env.BACKUP_DIR ?? "/var/lib/dompet-in/backups";
  const passphrase = options.passphrase ?? process.env.BACKUP_PASSPHRASE ?? "";
  const rawKeep =
    options.keep !== undefined
      ? options.keep
      : Number.parseInt(process.env.BACKUP_KEEP ?? "14", 10);
  const keep = Number.isInteger(rawKeep) && rawKeep > 0 ? rawKeep : 14;
  const telegramBotToken =
    options.telegramBotToken !== undefined
      ? options.telegramBotToken
      : process.env.TELEGRAM_BOT_TOKEN?.trim();
  const telegramChatId =
    options.telegramChatId !== undefined
      ? options.telegramChatId
      : process.env.TELEGRAM_ALLOWED_USER_ID?.trim();
  const now = options.now ?? new Date();

  if (typeof passphrase !== "string" || passphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new Error(
      `BACKUP_PASSPHRASE must be set and at least ${MIN_PASSPHRASE_LENGTH} characters long.`,
    );
  }

  fs.mkdirSync(backupDir, { recursive: true });

  const timestamp = formatJakartaTimestamp(now);
  const fileName = `dompet-${timestamp}.db.gz.enc`;
  const finalPath = path.join(backupDir, fileName);
  const tempDbPath = path.join(
    os.tmpdir(),
    `dompet-backup-${process.pid}-${crypto.randomBytes(6).toString("hex")}.db`,
  );
  const tempEncPath = path.join(
    backupDir,
    `.${fileName}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`,
  );

  let encrypted;
  try {
    const db = new Database(dbPath, { readonly: true, fileMustExist: true });
    try {
      await db.backup(tempDbPath);
    } finally {
      db.close();
    }

    const snapshotBytes = fs.readFileSync(tempDbPath);
    const compressed = zlib.gzipSync(snapshotBytes);
    encrypted = encryptBuffer(compressed, passphrase);

    fs.writeFileSync(tempEncPath, encrypted, { mode: 0o600 });
    fs.renameSync(tempEncPath, finalPath);
  } catch (err) {
    fs.rmSync(tempEncPath, { force: true });
    throw err;
  } finally {
    fs.rmSync(tempDbPath, { force: true });
  }

  const pruned = pruneBackups(backupDir, keep);
  const sizeKb = Math.max(1, Math.ceil(encrypted.length / 1024));
  console.log(
    `Backup created: ${finalPath} (${sizeKb} KB), pruned ${pruned.length} old file(s).`,
  );

  let telegramSent = false;
  if (telegramBotToken && telegramChatId) {
    const caption = `Backup rkadompet ${timestamp} (${sizeKb} KB)`;
    try {
      const result = await sendTelegramDocument({
        token: telegramBotToken,
        chatId: telegramChatId,
        fileName,
        content: encrypted,
        caption,
      });
      if (result.ok) {
        telegramSent = true;
        console.log("Backup sent to Telegram.");
      } else {
        console.warn(
          `Warning: Telegram sendDocument failed (HTTP ${result.status}).`,
        );
      }
    } catch {
      console.warn("Warning: Telegram sendDocument failed (network error).");
    }
  }

  return {
    filePath: finalPath,
    fileName,
    sizeBytes: encrypted.length,
    prunedCount: pruned.length,
    telegramSent,
  };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  runBackup().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
