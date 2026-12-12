import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { runMigrations } from "../../scripts/lib/run-migrations.mjs";

describe("migration 0000 -> latest with existing data", () => {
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

  it("preserves all accounts, categories, transactions, and FK references across accounts table rebuild", () => {
    const workDir = makeTempDir("dompet-migration-test-");
    const dbPath = path.join(workDir, "test.db");
    const realDrizzleDir = path.resolve(process.cwd(), "drizzle");

    // Build a temp migrations folder containing only migration 0000
    const initialMigrationsDir = path.join(workDir, "migrations-0000");
    const initialMetaDir = path.join(initialMigrationsDir, "meta");
    fs.mkdirSync(initialMetaDir, { recursive: true });

    const realJournal = JSON.parse(
      fs.readFileSync(path.join(realDrizzleDir, "meta", "_journal.json"), "utf8"),
    ) as {
      version: string;
      dialect: string;
      entries: Array<{ idx: number; version: string; when: number; tag: string; breakpoints: boolean }>;
    };
    const firstEntry = realJournal.entries[0];
    expect(firstEntry.tag).toBe("0000_large_songbird");

    fs.copyFileSync(
      path.join(realDrizzleDir, `${firstEntry.tag}.sql`),
      path.join(initialMigrationsDir, `${firstEntry.tag}.sql`),
    );
    fs.writeFileSync(
      path.join(initialMetaDir, "_journal.json"),
      JSON.stringify(
        {
          version: realJournal.version,
          dialect: realJournal.dialect,
          entries: [firstEntry],
        },
        null,
        2,
      ),
      "utf8",
    );

    const sqlite = new Database(dbPath);
    try {
      sqlite.pragma("journal_mode = WAL");
      sqlite.pragma("foreign_keys = ON");

      // Apply only 0000
      runMigrations(sqlite, initialMigrationsDir);

      // Insert 2 accounts, 1 category, income, expense, transfer + fee child row
      const acc1Id = Number(
        sqlite
          .prepare(
            `INSERT INTO accounts (name, kind, opening_balance, opening_date) VALUES (?, ?, ?, ?)`,
          )
          .run("BRI", "bank", 3_000_000, "2026-12-01").lastInsertRowid,
      );
      const acc2Id = Number(
        sqlite
          .prepare(
            `INSERT INTO accounts (name, kind, opening_balance, opening_date) VALUES (?, ?, ?, ?)`,
          )
          .run("GoPay", "ewallet", 100_000, "2026-12-01").lastInsertRowid,
      );
      const catId = Number(
        sqlite
          .prepare(
            `INSERT INTO categories (name, kind, "group") VALUES (?, ?, ?)`,
          )
          .run("Umum", "expense", "needs").lastInsertRowid,
      );

      // Income
      sqlite
        .prepare(
          `INSERT INTO transactions (occurred_on, type, amount, account_id, category_id, note) VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run("2026-12-02", "income", 2_000_000, acc1Id, catId, "Kiriman");

      // Expense
      sqlite
        .prepare(
          `INSERT INTO transactions (occurred_on, type, amount, account_id, category_id, note) VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run("2026-12-03", "expense", 35_000, acc2Id, catId, "Makan");

      // Transfer + fee child row
      const transferId = Number(
        sqlite
          .prepare(
            `INSERT INTO transactions (occurred_on, type, amount, account_id, to_account_id, note) VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .run("2026-12-04", "transfer", 500_000, acc1Id, acc2Id, "Top up")
          .lastInsertRowid,
      );
      sqlite
        .prepare(
          `INSERT INTO transactions (occurred_on, type, amount, account_id, category_id, note, parent_id) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          "2026-12-04",
          "expense",
          1_000,
          acc1Id,
          catId,
          "Biaya transfer",
          transferId,
        );

      const beforeTxns = sqlite
        .prepare(
          `SELECT id, type, amount, account_id, to_account_id, category_id, parent_id FROM transactions ORDER BY id`,
        )
        .all();

      // Run real drizzle/ migrations (includes 0001 which rebuilds accounts)
      runMigrations(sqlite, realDrizzleDir);

      // Assert row counts unchanged
      const accountCount = (
        sqlite.prepare(`SELECT COUNT(*) AS cnt FROM accounts`).get() as { cnt: number }
      ).cnt;
      const categoryCount = (
        sqlite.prepare(`SELECT COUNT(*) AS cnt FROM categories`).get() as { cnt: number }
      ).cnt;
      const txnCount = (
        sqlite.prepare(`SELECT COUNT(*) AS cnt FROM transactions`).get() as { cnt: number }
      ).cnt;

      expect(accountCount).toBe(2);
      expect(categoryCount).toBe(1);
      expect(txnCount).toBe(4);

      // Assert transactions still reference the exact same account ids
      const afterTxns = sqlite
        .prepare(
          `SELECT id, type, amount, account_id, to_account_id, category_id, parent_id FROM transactions ORDER BY id`,
        )
        .all();
      expect(afterTxns).toEqual(beforeTxns);

      // Assert PRAGMA foreign_key_check is empty and foreign_keys is ON
      expect(sqlite.pragma("foreign_key_check")).toEqual([]);
      expect(sqlite.pragma("foreign_keys", { simple: true })).toBe(1);

      // Assert an investment account can now be inserted
      const db = drizzle(sqlite, { schema });
      const [pluang] = db
        .insert(schema.accounts)
        .values({
          name: "Pluang",
          kind: "investment",
          openingBalance: 0,
          openingDate: "2026-12-01",
        })
        .returning()
        .all();
      expect(pluang.kind).toBe("investment");

      // Assert an invalid kind is still rejected
      expect(() => {
        sqlite
          .prepare(
            `INSERT INTO accounts (name, kind, opening_balance, opening_date) VALUES (?, ?, ?, ?)`,
          )
          .run("Invalid", "crypto_wallet", 0, "2026-12-01");
      }).toThrow();

      // Assert 0002 backfilled reviewed_at on every existing transaction and created default app_settings
      const reviewedRows = sqlite
        .prepare(`SELECT id, created_at, reviewed_at FROM transactions ORDER BY id`)
        .all() as Array<{ id: number; created_at: string; reviewed_at: string | null }>;
      expect(reviewedRows).toHaveLength(4);
      for (const row of reviewedRows) {
        expect(row.reviewed_at).toBe(row.created_at);
        expect(row.reviewed_at).not.toBeNull();
      }

      const settingsRow = sqlite
        .prepare(
          `SELECT id, monthly_allowance, savings_floor, allowance_category_id FROM app_settings WHERE id = 1`,
        )
        .get() as
        | {
            id: number;
            monthly_allowance: number;
            savings_floor: number;
            allowance_category_id: number | null;
          }
        | undefined;
      expect(settingsRow).toEqual({
        id: 1,
        monthly_allowance: 3_000_000,
        savings_floor: 1_000_000,
        allowance_category_id: null,
      });
    } finally {
      sqlite.close();
    }
  });

  it("migrates 0001 -> latest: marks all existing web and telegram transactions reviewed, sets category defaults, and creates app_settings", () => {
    const workDir = makeTempDir("dompet-migration-0001-test-");
    const dbPath = path.join(workDir, "test.db");
    const realDrizzleDir = path.resolve(process.cwd(), "drizzle");

    // Build a temp migrations folder containing 0000 and 0001 only
    const prevMigrationsDir = path.join(workDir, "migrations-0001");
    const prevMetaDir = path.join(prevMigrationsDir, "meta");
    fs.mkdirSync(prevMetaDir, { recursive: true });

    const realJournal = JSON.parse(
      fs.readFileSync(path.join(realDrizzleDir, "meta", "_journal.json"), "utf8"),
    ) as {
      version: string;
      dialect: string;
      entries: Array<{ idx: number; version: string; when: number; tag: string; breakpoints: boolean }>;
    };
    const entriesUpTo0001 = realJournal.entries.filter((e) => e.idx <= 1);
    expect(entriesUpTo0001).toHaveLength(2);

    for (const entry of entriesUpTo0001) {
      fs.copyFileSync(
        path.join(realDrizzleDir, `${entry.tag}.sql`),
        path.join(prevMigrationsDir, `${entry.tag}.sql`),
      );
    }
    fs.writeFileSync(
      path.join(prevMetaDir, "_journal.json"),
      JSON.stringify(
        {
          version: realJournal.version,
          dialect: realJournal.dialect,
          entries: entriesUpTo0001,
        },
        null,
        2,
      ),
      "utf8",
    );

    const sqlite = new Database(dbPath);
    try {
      sqlite.pragma("journal_mode = WAL");
      sqlite.pragma("foreign_keys = ON");

      runMigrations(sqlite, prevMigrationsDir);

      const accId = Number(
        sqlite
          .prepare(
            `INSERT INTO accounts (name, kind, opening_balance, opening_date) VALUES (?, ?, ?, ?)`,
          )
          .run("BCA", "bank", 1_000_000, "2026-12-01").lastInsertRowid,
      );
      const expenseCatId = Number(
        sqlite
          .prepare(
            `INSERT INTO categories (name, kind, "group") VALUES (?, ?, ?)`,
          )
          .run("Makan", "expense", "needs").lastInsertRowid,
      );
      const incomeCatId = Number(
        sqlite
          .prepare(`INSERT INTO categories (name, kind, "group") VALUES (?, ?, NULL)`)
          .run("Uang Saku", "income").lastInsertRowid,
      );

      sqlite
        .prepare(
          `INSERT INTO transactions (occurred_on, type, amount, account_id, category_id, source, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          "2026-12-02",
          "expense",
          25_000,
          accId,
          expenseCatId,
          "web",
          "Nasi goreng",
          "2026-12-02 05:00:00",
        );
      sqlite
        .prepare(
          `INSERT INTO transactions (occurred_on, type, amount, account_id, category_id, source, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          "2026-12-03",
          "expense",
          15_000,
          accId,
          expenseCatId,
          "telegram",
          "Kopi",
          "2026-12-03 08:30:00",
        );

      runMigrations(sqlite, realDrizzleDir);

      const txns = sqlite
        .prepare(
          `SELECT source, created_at, reviewed_at FROM transactions ORDER BY id`,
        )
        .all() as Array<{ source: string; created_at: string; reviewed_at: string | null }>;
      expect(txns).toEqual([
        {
          source: "web",
          created_at: "2026-12-02 05:00:00",
          reviewed_at: "2026-12-02 05:00:00",
        },
        {
          source: "telegram",
          created_at: "2026-12-03 08:30:00",
          reviewed_at: "2026-12-03 08:30:00",
        },
      ]);

      const cat = sqlite
        .prepare(`SELECT is_fixed, due_day FROM categories WHERE id = ?`)
        .get(expenseCatId) as { is_fixed: number; due_day: number | null };
      expect(cat).toEqual({ is_fixed: 0, due_day: null });

      const settings = sqlite
        .prepare(
          `SELECT id, monthly_allowance, savings_floor, allowance_category_id FROM app_settings`,
        )
        .all();
      expect(settings).toEqual([
        {
          id: 1,
          monthly_allowance: 3_000_000,
          savings_floor: 1_000_000,
          allowance_category_id: null,
        },
      ]);

      // Verify app_settings constraints: id = 1, non-negative amounts, ON DELETE SET NULL
      expect(() => {
        sqlite.prepare(`INSERT INTO app_settings (id) VALUES (2)`).run();
      }).toThrow();
      expect(() => {
        sqlite
          .prepare(`UPDATE app_settings SET monthly_allowance = -1 WHERE id = 1`)
          .run();
      }).toThrow();
      expect(() => {
        sqlite
          .prepare(`UPDATE app_settings SET savings_floor = -1 WHERE id = 1`)
          .run();
      }).toThrow();

      sqlite
        .prepare(
          `UPDATE app_settings SET allowance_category_id = ? WHERE id = 1`,
        )
        .run(incomeCatId);
      sqlite.prepare(`DELETE FROM categories WHERE id = ?`).run(incomeCatId);
      const afterDelete = sqlite
        .prepare(`SELECT allowance_category_id FROM app_settings WHERE id = 1`)
        .get() as { allowance_category_id: number | null };
      expect(afterDelete.allowance_category_id).toBeNull();
    } finally {
      sqlite.close();
    }
  });
});
