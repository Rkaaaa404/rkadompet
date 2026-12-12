import path from "node:path";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { runMigrations } from "../../scripts/lib/run-migrations.mjs";

describe("SQLite schema constraints and cascades", () => {
  let sqlite: Database.Database;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeEach(() => {
    sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    runMigrations(sqlite, path.resolve(process.cwd(), "drizzle"));
    db = drizzle(sqlite, { schema });
  });

  afterEach(() => {
    sqlite.close();
  });

  it("rejects inserting a transfer with category_id set", () => {
    const [bca] = db
      .insert(schema.accounts)
      .values({ name: "BCA", kind: "bank", openingDate: "2026-11-01" })
      .returning()
      .all();
    const [gopay] = db
      .insert(schema.accounts)
      .values({ name: "GoPay", kind: "ewallet", openingDate: "2026-11-01" })
      .returning()
      .all();
    const [makan] = db
      .insert(schema.categories)
      .values({ name: "Makan", kind: "expense", group: "needs" })
      .returning()
      .all();

    expect(() => {
      db.insert(schema.transactions)
        .values({
          occurredOn: "2026-11-02",
          type: "transfer",
          amount: 500_000,
          accountId: bca.id,
          toAccountId: gopay.id,
          categoryId: makan.id,
        })
        .run();
    }).toThrow();
  });

  it("rejects inserting an expense with to_account_id set", () => {
    const [bca] = db
      .insert(schema.accounts)
      .values({ name: "BCA", kind: "bank", openingDate: "2026-11-01" })
      .returning()
      .all();
    const [gopay] = db
      .insert(schema.accounts)
      .values({ name: "GoPay", kind: "ewallet", openingDate: "2026-11-01" })
      .returning()
      .all();
    const [makan] = db
      .insert(schema.categories)
      .values({ name: "Makan", kind: "expense", group: "needs" })
      .returning()
      .all();

    expect(() => {
      db.insert(schema.transactions)
        .values({
          occurredOn: "2026-11-03",
          type: "expense",
          amount: 35_000,
          accountId: bca.id,
          toAccountId: gopay.id,
          categoryId: makan.id,
        })
        .run();
    }).toThrow();
  });

  it("rejects inserting an expense category with null group", () => {
    expect(() => {
      db.insert(schema.categories)
        .values({ name: "Invalid Expense", kind: "expense", group: null })
        .run();
    }).toThrow();
  });

  it("cascades deletion from a transfer to its fee child transaction", () => {
    const [bca] = db
      .insert(schema.accounts)
      .values({ name: "BCA", kind: "bank", openingDate: "2026-11-01" })
      .returning()
      .all();
    const [gopay] = db
      .insert(schema.accounts)
      .values({ name: "GoPay", kind: "ewallet", openingDate: "2026-11-01" })
      .returning()
      .all();
    const [adminFee] = db
      .insert(schema.categories)
      .values({ name: "Biaya Admin", kind: "expense", group: "needs" })
      .returning()
      .all();

    const [transfer] = db
      .insert(schema.transactions)
      .values({
        occurredOn: "2026-11-02",
        type: "transfer",
        amount: 500_000,
        accountId: bca.id,
        toAccountId: gopay.id,
      })
      .returning()
      .all();

    const [fee] = db
      .insert(schema.transactions)
      .values({
        occurredOn: "2026-11-02",
        type: "expense",
        amount: 1_000,
        accountId: bca.id,
        categoryId: adminFee.id,
        parentId: transfer.id,
      })
      .returning()
      .all();

    expect(fee.parentId).toBe(transfer.id);

    db.delete(schema.transactions)
      .where(eq(schema.transactions.id, transfer.id))
      .run();

    const remaining = db.select().from(schema.transactions).all();
    expect(remaining).toHaveLength(0);
  });

  it("enforces investment_valuations constraints and ON DELETE RESTRICT", () => {
    const [pluang] = db
      .insert(schema.accounts)
      .values({ name: "Pluang", kind: "investment", openingDate: "2026-12-01" })
      .returning()
      .all();

    db.insert(schema.investmentValuations)
      .values({
        accountId: pluang.id,
        valuedOn: "2026-12-10",
        assetClass: "saham_us",
        value: 600_000,
      })
      .run();

    // Duplicate (account_id, valued_on, asset_class) rejected
    expect(() => {
      db.insert(schema.investmentValuations)
        .values({
          accountId: pluang.id,
          valuedOn: "2026-12-10",
          assetClass: "saham_us",
          value: 700_000,
        })
        .run();
    }).toThrow();

    // Negative value rejected
    expect(() => {
      db.insert(schema.investmentValuations)
        .values({
          accountId: pluang.id,
          valuedOn: "2026-12-10",
          assetClass: "kripto",
          value: -1,
        })
        .run();
    }).toThrow();

    // Invalid asset_class rejected
    expect(() => {
      sqlite
        .prepare(
          `INSERT INTO investment_valuations (account_id, valued_on, asset_class, value) VALUES (?, ?, ?, ?)`,
        )
        .run(pluang.id, "2026-12-10", "nft", 100_000);
    }).toThrow();

    // ON DELETE RESTRICT prevents deleting account with valuations
    expect(() => {
      db.delete(schema.accounts).where(eq(schema.accounts.id, pluang.id)).run();
    }).toThrow();
  });
});
