import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import Database from "better-sqlite3";
import { decryptBuffer } from "./lib/backup-crypto.mjs";

export function restoreBackup({ inputPath, outputPath, passphrase }) {
  if (!inputPath || !outputPath) {
    throw new Error("Both inputPath and outputPath are required.");
  }
  if (typeof passphrase !== "string" || passphrase.length === 0) {
    throw new Error("BACKUP_PASSPHRASE is required.");
  }

  const encrypted = fs.readFileSync(inputPath);
  const compressed = decryptBuffer(encrypted, passphrase);
  const sqliteBytes = zlib.gunzipSync(compressed);

  const outDir = path.dirname(path.resolve(outputPath));
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outputPath, sqliteBytes, { mode: 0o600 });

  const db = new Database(outputPath, { readonly: true, fileMustExist: true });
  try {
    const integrity = db.pragma("integrity_check", { simple: true });
    const countOf = (table) => {
      const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get();
      return Number(row.count);
    };

    const counts = {
      accounts: countOf("accounts"),
      categories: countOf("categories"),
      transactions: countOf("transactions"),
    };

    return { integrity, counts };
  } finally {
    db.close();
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const [inputPath, outputPath] = process.argv.slice(2);
  if (!inputPath || !outputPath) {
    console.error("Usage: node scripts/restore-backup.mjs <file.enc> <out.db>");
    process.exit(1);
  }

  const passphrase = process.env.BACKUP_PASSPHRASE ?? "";
  if (!passphrase) {
    console.error("Error: BACKUP_PASSPHRASE environment variable is not set.");
    process.exit(1);
  }

  try {
    const result = restoreBackup({ inputPath, outputPath, passphrase });
    console.log(`Restored database to ${outputPath}`);
    console.log(`PRAGMA integrity_check: ${result.integrity}`);
    console.log(
      `Row counts: accounts=${result.counts.accounts}, categories=${result.counts.categories}, transactions=${result.counts.transactions}`,
    );
    if (result.integrity !== "ok") {
      process.exit(1);
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
