import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppDatabase } from "@/db";
import * as schema from "@/db/schema";
import {
  createAccount,
  deleteOrDeactivateAccount,
  updateAccount,
} from "@/lib/services/accounts";
import { ServiceError } from "@/lib/services/errors";
import {
  deleteSnapshot,
  listSnapshots,
  saveSnapshot,
} from "@/lib/services/investments";
import { loadLedger } from "@/lib/services/ledger-data";
import { postAdjustment, reconcileAccount } from "@/lib/services/reconcile";
import {
  createTransaction,
  updateTransaction,
} from "@/lib/services/transactions";
import { runMigrations } from "../../scripts/lib/run-migrations.mjs";

function seedCategories(db: AppDatabase) {
  const defaults: (typeof schema.categories.$inferInsert)[] = [
    { name: "Makan", kind: "expense", group: "needs", aliases: '["makan"]' },
    { name: "Biaya Admin", kind: "expense", group: "needs", aliases: '["admin"]' },
    { name: "Uang Saku", kind: "income", group: null, aliases: '["uangsaku"]' },
  ];
  for (const row of defaults) {
    db.insert(schema.categories).values(row).run();
  }
}

describe("investment account rules and snapshot service", () => {
  let sqlite: Database.Database;
  let db: AppDatabase;
  let makanId: number;
  let uangSakuId: number;

  beforeEach(() => {
    sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    runMigrations(sqlite, path.resolve(process.cwd(), "drizzle"));
    db = drizzle(sqlite, { schema });
    seedCategories(db);

    const cats = db.select().from(schema.categories).all();
    makanId = cats.find((c) => c.name === "Makan")!.id;
    uangSakuId = cats.find((c) => c.name === "Uang Saku")!.id;
  });

  afterEach(() => {
    sqlite.close();
  });

  it("rejects negative opening balance for investment accounts", () => {
    expect(() =>
      createAccount(db, {
        name: "Pluang",
        kind: "investment",
        openingBalance: -100_000,
        openingDate: "2026-12-01",
        aliases: "pluang",
      }),
    ).toThrow(ServiceError);
  });

  it("enforces transfer-only transactions on investment accounts and charges transfer fee to the non-investment side", () => {
    const bri = createAccount(db, {
      name: "BRI",
      kind: "bank",
      openingBalance: 3_000_000,
      openingDate: "2026-12-01",
      aliases: "bri",
    });
    const pluang = createAccount(db, {
      name: "Pluang",
      kind: "investment",
      openingBalance: 0,
      openingDate: "2026-12-01",
      aliases: "pluang",
    });
    const bibit = createAccount(db, {
      name: "Bibit",
      kind: "investment",
      openingBalance: 0,
      openingDate: "2026-12-01",
      aliases: "bibit",
    });

    // Rejects income, expense, refund, adjustment on investment account
    expect(() =>
      createTransaction(db, {
        type: "income",
        occurredOn: "2026-12-02",
        amount: 100_000,
        accountId: pluang.id,
        categoryId: uangSakuId,
      }),
    ).toThrow(/Akun investasi hanya bisa menerima transfer/);

    expect(() =>
      createTransaction(db, {
        type: "expense",
        occurredOn: "2026-12-02",
        amount: 35_000,
        accountId: pluang.id,
        categoryId: makanId,
      }),
    ).toThrow(/Akun investasi hanya bisa menerima transfer/);

    expect(() =>
      createTransaction(db, {
        type: "refund",
        occurredOn: "2026-12-02",
        amount: 20_000,
        accountId: pluang.id,
        categoryId: makanId,
      }),
    ).toThrow(/Akun investasi hanya bisa menerima transfer/);

    expect(() =>
      createTransaction(db, {
        type: "adjustment",
        occurredOn: "2026-12-02",
        amount: 50_000,
        accountId: pluang.id,
      }),
    ).toThrow(/Akun investasi hanya bisa menerima transfer/);

    // Bank -> Investment with fee: fee goes to Bank (accountId)
    const topup = createTransaction(
      db,
      {
        type: "transfer",
        occurredOn: "2026-12-02",
        amount: 1_000_000,
        accountId: bri.id,
        toAccountId: pluang.id,
        note: "Top up Pluang",
      },
      { fee: 2_500 },
    );
    const topupFee = db
      .select()
      .from(schema.transactions)
      .all()
      .find((t) => t.parentId === topup.id);
    expect(topupFee?.accountId).toBe(bri.id);
    expect(topupFee?.amount).toBe(2_500);

    // Investment -> Bank with fee: fee MUST be charged to Bank (toAccountId), not Pluang
    const withdraw = createTransaction(
      db,
      {
        type: "transfer",
        occurredOn: "2026-12-05",
        amount: 200_000,
        accountId: pluang.id,
        toAccountId: bri.id,
        note: "Tarik Pluang",
      },
      { fee: 4_500 },
    );
    const withdrawFee = db
      .select()
      .from(schema.transactions)
      .all()
      .find((t) => t.parentId === withdraw.id);
    expect(withdrawFee?.accountId).toBe(bri.id);
    expect(withdrawFee?.amount).toBe(4_500);

    // Updating withdrawal fee still charges non-investment side
    updateTransaction(
      db,
      withdraw.id,
      {
        type: "transfer",
        occurredOn: "2026-12-05",
        amount: 200_000,
        accountId: pluang.id,
        toAccountId: bri.id,
        note: "Tarik Pluang updated",
      },
      { fee: 5_000 },
    );
    const updatedFee = db
      .select()
      .from(schema.transactions)
      .all()
      .find((t) => t.parentId === withdraw.id);
    expect(updatedFee?.accountId).toBe(bri.id);
    expect(updatedFee?.amount).toBe(5_000);

    // Investment -> Investment with fee is rejected
    expect(() =>
      createTransaction(
        db,
        {
          type: "transfer",
          occurredOn: "2026-12-06",
          amount: 100_000,
          accountId: pluang.id,
          toAccountId: bibit.id,
        },
        { fee: 2_500 },
      ),
    ).toThrow(ServiceError);
  });

  it("blocks kind changes to/from investment when transactions or valuations exist, and deactivates on delete", () => {
    const bri = createAccount(db, {
      name: "BRI",
      kind: "bank",
      openingBalance: 1_000_000,
      openingDate: "2026-12-01",
      aliases: "",
    });
    const pluang = createAccount(db, {
      name: "Pluang",
      kind: "investment",
      openingBalance: 500_000,
      openingDate: "2026-12-01",
      aliases: "",
    });
    const emptyInv = createAccount(db, {
      name: "EmptyInv",
      kind: "investment",
      openingBalance: 0,
      openingDate: "2026-12-01",
      aliases: "",
    });

    // Changing kind on unused investment account succeeds
    const converted = updateAccount(db, emptyInv.id, {
      name: "EmptyInv",
      kind: "bank",
      openingBalance: 0,
      openingDate: "2026-12-01",
      aliases: "",
    });
    expect(converted.kind).toBe("bank");
    expect(deleteOrDeactivateAccount(db, emptyInv.id)).toEqual({
      action: "deleted",
    });

    // Save a valuation on Pluang -> kind change blocked, delete deactivates
    saveSnapshot(
      db,
      pluang.id,
      "2026-12-10",
      { saham_us: 600_000 },
      "2026-12-11",
    );

    expect(() =>
      updateAccount(db, pluang.id, {
        name: "Pluang",
        kind: "bank",
        openingBalance: 500_000,
        openingDate: "2026-12-01",
        aliases: "",
      }),
    ).toThrow(/tidak bisa diubah/i);

    expect(deleteOrDeactivateAccount(db, pluang.id)).toEqual({
      action: "deactivated",
    });
    const deactivated = db
      .select()
      .from(schema.accounts)
      .all()
      .find((a) => a.id === pluang.id);
    expect(deactivated?.active).toBe(false);

    // Bank with a transaction cannot change to investment
    createTransaction(db, {
      type: "expense",
      occurredOn: "2026-12-02",
      amount: 10_000,
      accountId: bri.id,
      categoryId: makanId,
    });
    expect(() =>
      updateAccount(db, bri.id, {
        name: "BRI",
        kind: "investment",
        openingBalance: 1_000_000,
        openingDate: "2026-12-01",
        aliases: "",
      }),
    ).toThrow(/tidak bisa diubah/i);
  });

  it("rejects reconcileAccount and postAdjustment on investment accounts", () => {
    const pluang = createAccount(db, {
      name: "Pluang",
      kind: "investment",
      openingBalance: 1_000_000,
      openingDate: "2026-12-01",
      aliases: "",
    });

    expect(() =>
      reconcileAccount(db, pluang.id, 1_100_000, "2026-12-10"),
    ).toThrow(/rekonsiliasi/i);
    expect(() =>
      postAdjustment(db, pluang.id, 100_000, "2026-12-10"),
    ).toThrow(/rekonsiliasi/i);
  });

  it("saves, replaces, lists newest-first, validates, and deletes investment snapshots", () => {
    const bri = createAccount(db, {
      name: "BRI",
      kind: "bank",
      openingBalance: 1_000_000,
      openingDate: "2026-12-01",
      aliases: "",
    });
    const pluang = createAccount(db, {
      name: "Pluang",
      kind: "investment",
      openingBalance: 0,
      openingDate: "2026-12-01",
      aliases: "",
    });

    const today = "2026-12-11";

    // Rejects non-investment account
    expect(() =>
      saveSnapshot(db, bri.id, "2026-12-10", { saham_us: 100_000 }, today),
    ).toThrow(/akun investasi/i);

    // Rejects future date
    expect(() =>
      saveSnapshot(db, pluang.id, "2026-12-12", { saham_us: 100_000 }, today),
    ).toThrow(/masa depan/i);

    // Rejects before openingDate
    expect(() =>
      saveSnapshot(db, pluang.id, "2026-11-30", { saham_us: 100_000 }, today),
    ).toThrow(/tanggal mulai/i);

    // Rejects all blank or 0
    expect(() =>
      saveSnapshot(
        db,
        pluang.id,
        "2026-12-10",
        { saham_us: 0, kripto: null },
        today,
      ),
    ).toThrow(ServiceError);

    // Save two snapshots
    const snap1 = saveSnapshot(
      db,
      pluang.id,
      "2026-12-05",
      { saham_us: 500_000, emas: 0, kripto: 200_000 },
      today,
    );
    expect(snap1).toEqual({
      valuedOn: "2026-12-05",
      rows: [
        { assetClass: "saham_us", value: 500_000 },
        { assetClass: "kripto", value: 200_000 },
      ],
      total: 700_000,
    });

    saveSnapshot(
      db,
      pluang.id,
      "2026-12-10",
      { saham_us: 600_000, kripto: 300_000, emas: 150_000 },
      today,
    );

    // Replace 2026-12-05 dropping kripto
    saveSnapshot(
      db,
      pluang.id,
      "2026-12-05",
      { saham_us: 550_000, kripto: 0 },
      today,
    );

    const listed = listSnapshots(db, pluang.id);
    expect(listed.map((s) => s.valuedOn)).toEqual(["2026-12-10", "2026-12-05"]);
    expect(listed[0].total).toBe(1_050_000);
    expect(listed[1]).toEqual({
      valuedOn: "2026-12-05",
      rows: [{ assetClass: "saham_us", value: 550_000 }],
      total: 550_000,
    });

    // loadLedger includes valuations
    const ledger = loadLedger(db);
    expect(ledger.valuations).toHaveLength(4);

    // Delete 2026-12-05 snapshot
    deleteSnapshot(db, pluang.id, "2026-12-05");
    expect(listSnapshots(db, pluang.id)).toHaveLength(1);

    // Deleting non-existent snapshot throws
    expect(() => deleteSnapshot(db, pluang.id, "2026-12-05")).toThrow(
      ServiceError,
    );
  });
});
