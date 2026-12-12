import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { runMigrations } from "../../scripts/lib/run-migrations.mjs";
import {
  BACKUP_MAGIC,
  decryptBuffer,
  encryptBuffer,
} from "../../scripts/lib/backup-crypto.mjs";
import { pruneBackups, runBackup } from "../../scripts/backup.mjs";
import { restoreBackup } from "../../scripts/restore-backup.mjs";

const VALID_PASSPHRASE = "test-backup-passphrase-1234";

describe("backup crypto", () => {
  it("encrypts and decrypts back to identical bytes", () => {
    const plaintext = Buffer.from(
      "dompet-in sqlite snapshot payload 1234567890",
      "utf8",
    );
    const encrypted = encryptBuffer(plaintext, VALID_PASSPHRASE);

    expect(encrypted.subarray(0, BACKUP_MAGIC.length).equals(BACKUP_MAGIC)).toBe(
      true,
    );
    expect(encrypted.equals(plaintext)).toBe(false);

    const decrypted = decryptBuffer(encrypted, VALID_PASSPHRASE);
    expect(decrypted.equals(plaintext)).toBe(true);
  });

  it("throws on wrong passphrase", () => {
    const plaintext = Buffer.from("secret ledger bytes", "utf8");
    const encrypted = encryptBuffer(plaintext, VALID_PASSPHRASE);

    expect(() =>
      decryptBuffer(encrypted, "wrong-passphrase-9999"),
    ).toThrow(/decryption failed/i);
  });

  it("throws when a ciphertext byte is tampered with", () => {
    const plaintext = Buffer.from("integrity protected payload", "utf8");
    const encrypted = encryptBuffer(plaintext, VALID_PASSPHRASE);

    const tampered = Buffer.from(encrypted);
    tampered[tampered.length - 1] ^= 0xff;

    expect(() => decryptBuffer(tampered, VALID_PASSPHRASE)).toThrow(
      /decryption failed/i,
    );
  });

  it("throws on wrong magic header", () => {
    const plaintext = Buffer.from("magic header check", "utf8");
    const encrypted = encryptBuffer(plaintext, VALID_PASSPHRASE);

    const badMagic = Buffer.from(encrypted);
    badMagic.write("WRONGMAG1", 0, "ascii");

    expect(() => decryptBuffer(badMagic, VALID_PASSPHRASE)).toThrow(
      /magic/i,
    );
  });
});

describe("backup and restore end-to-end", () => {
  const tempDirs: string[] = [];

  function makeTempDir(prefix: string): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it("backs up a migrated SQLite database and restores it intact", async () => {
    const workDir = makeTempDir("dompet-backup-e2e-");
    const srcDbPath = path.join(workDir, "source.db");
    const backupDir = path.join(workDir, "backups");
    const restoredDbPath = path.join(workDir, "restored.db");

    const sqlite = new Database(srcDbPath);
    try {
      sqlite.pragma("journal_mode = WAL");
      sqlite.pragma("foreign_keys = ON");
      runMigrations(sqlite, path.resolve(process.cwd(), "drizzle"));
      const db = drizzle(sqlite, { schema });

      db.insert(schema.accounts)
        .values({
          name: "BCA",
          kind: "bank",
          openingBalance: 1_500_000,
          openingDate: "2026-11-01",
        })
        .run();
    } finally {
      sqlite.close();
    }

    const backupResult = await runBackup({
      dbPath: srcDbPath,
      backupDir,
      passphrase: VALID_PASSPHRASE,
      keep: 14,
      telegramBotToken: "",
      telegramChatId: "",
      now: new Date("2026-12-10T20:00:00Z"),
    });

    expect(backupResult.fileName).toBe("dompet-20261211-0300.db.gz.enc");
    expect(backupResult.telegramSent).toBe(false);
    expect(fs.existsSync(backupResult.filePath)).toBe(true);

    const restoreResult = restoreBackup({
      inputPath: backupResult.filePath,
      outputPath: restoredDbPath,
      passphrase: VALID_PASSPHRASE,
    });

    expect(restoreResult.integrity).toBe("ok");
    expect(restoreResult.counts.accounts).toBe(1);
    expect(restoreResult.counts.categories).toBe(0);
    expect(restoreResult.counts.transactions).toBe(0);
  });

  it("retains only the newest 14 encrypted backup files", () => {
    const backupDir = makeTempDir("dompet-backup-retention-");

    for (let i = 1; i <= 16; i += 1) {
      const day = String(i).padStart(2, "0");
      fs.writeFileSync(
        path.join(backupDir, `dompet-202612${day}-0300.db.gz.enc`),
        `dummy-${i}`,
      );
    }

    const deleted = pruneBackups(backupDir, 14);
    const remaining = fs
      .readdirSync(backupDir)
      .filter((name) => name.endsWith(".enc"))
      .sort();

    expect(deleted).toHaveLength(2);
    expect(remaining).toHaveLength(14);
    expect(remaining).not.toContain("dompet-20261201-0300.db.gz.enc");
    expect(remaining).not.toContain("dompet-20261202-0300.db.gz.enc");
    expect(remaining).toContain("dompet-20261203-0300.db.gz.enc");
    expect(remaining).toContain("dompet-20261216-0300.db.gz.enc");
  });
});
