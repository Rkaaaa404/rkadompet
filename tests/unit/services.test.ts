import path from "node:path";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppDatabase } from "@/db";
import * as schema from "@/db/schema";
import { runMigrations } from "../../scripts/lib/run-migrations.mjs";
import { balanceOf } from "@/lib/ledger";
import {
  createAccount,
  deleteOrDeactivateAccount,
  parseAliases,
} from "@/lib/services/accounts";
import {
  archiveCategory,
  createCategory,
  updateCategory,
} from "@/lib/services/categories";
import { ServiceError } from "@/lib/services/errors";
import { loadLedger } from "@/lib/services/ledger-data";
import { postAdjustment, reconcileAccount } from "@/lib/services/reconcile";
import { getSettings, updateSettings } from "@/lib/services/settings";
import {
  countUnreviewed,
  createTransaction,
  deleteTransaction,
  listTransactions,
  listUnreviewed,
  markReviewed,
  reviewDatesJakarta,
  updateTransaction,
} from "@/lib/services/transactions";

function seedDefaultCategories(db: AppDatabase) {
  const defaults: (typeof schema.categories.$inferInsert)[] = [
    { name: "Makan", kind: "expense", group: "needs", aliases: '["makan"]' },
    { name: "Biaya Admin", kind: "expense", group: "needs", aliases: '["admin"]' },
    { name: "Belanja", kind: "expense", group: "wants", aliases: '["belanja"]' },
    { name: "Uang Saku", kind: "income", group: null, aliases: '["uangsaku"]' },
  ];
  for (const row of defaults) {
    db.insert(schema.categories).values(row).run();
  }
}

describe("dompet-in services", () => {
  let sqlite: Database.Database;
  let db: AppDatabase;

  beforeEach(() => {
    sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    runMigrations(sqlite, path.resolve(process.cwd(), "drizzle"));
    db = drizzle(sqlite, { schema });
    seedDefaultCategories(db);
  });

  afterEach(() => {
    sqlite.close();
  });

  it("stores liability opening debt as negative opening_balance and normalizes aliases", () => {
    const spay = createAccount(db, {
      name: "SPayLater",
      kind: "liability",
      openingBalance: 200_000,
      openingDate: "2026-12-01",
      aliases: " SPay , spaylater, SPAY ",
    });

    expect(spay.openingBalance).toBe(-200_000);
    expect(JSON.parse(spay.aliases)).toEqual(["spay", "spaylater"]);
    expect(parseAliases("A, b, a,  , C")).toEqual(["a", "b", "c"]);
  });

  it("creates 2 rows for transfer with fee, updates fee to 0 removing child, and deletes both on cascade", () => {
    const bca = createAccount(db, {
      name: "BCA",
      kind: "bank",
      openingBalance: 1_000_000,
      openingDate: "2026-12-01",
      aliases: "",
    });
    const gopay = createAccount(db, {
      name: "GoPay",
      kind: "ewallet",
      openingBalance: 0,
      openingDate: "2026-12-01",
      aliases: "",
    });

    const transfer = createTransaction(
      db,
      {
        type: "transfer",
        occurredOn: "2026-12-05",
        amount: 200_000,
        accountId: bca.id,
        toAccountId: gopay.id,
        categoryId: null,
        note: "Top up",
        source: "web",
      },
      { fee: 1_000 },
    );

    const allRowsAfterCreate = db.select().from(schema.transactions).all();
    expect(allRowsAfterCreate).toHaveLength(2);
    const feeChild = allRowsAfterCreate.find((r) => r.parentId === transfer.id);
    expect(feeChild).toBeDefined();
    expect(feeChild?.amount).toBe(1_000);
    expect(feeChild?.note).toBe("Biaya transfer");

    const listed = listTransactions(db, { month: "2026-12" });
    expect(listed).toHaveLength(1);
    expect(listed[0].fee).toBe(1_000);

    // Update fee from 1_000 to 0 -> child removed
    updateTransaction(
      db,
      transfer.id,
      {
        type: "transfer",
        occurredOn: "2026-12-05",
        amount: 200_000,
        accountId: bca.id,
        toAccountId: gopay.id,
        categoryId: null,
        note: "Top up gratis",
        source: "web",
      },
      { fee: 0 },
    );
    expect(db.select().from(schema.transactions).all()).toHaveLength(1);

    // Add fee back, then delete transfer -> both removed
    updateTransaction(
      db,
      transfer.id,
      {
        type: "transfer",
        occurredOn: "2026-12-05",
        amount: 200_000,
        accountId: bca.id,
        toAccountId: gopay.id,
        categoryId: null,
        note: "Top up",
        source: "web",
      },
      { fee: 2_500 },
    );
    expect(db.select().from(schema.transactions).all()).toHaveLength(2);

    deleteTransaction(db, transfer.id);
    expect(db.select().from(schema.transactions).all()).toHaveLength(0);
  });

  it("rejects dates before opening_date and categories of the wrong kind", () => {
    const bca = createAccount(db, {
      name: "BCA",
      kind: "bank",
      openingBalance: 500_000,
      openingDate: "2026-12-05",
      aliases: "",
    });
    const cats = db.select().from(schema.categories).all();
    const makan = cats.find((c) => c.name === "Makan")!;
    const uangSaku = cats.find((c) => c.name === "Uang Saku")!;

    // Before opening_date
    expect(() =>
      createTransaction(db, {
        type: "expense",
        occurredOn: "2026-12-04",
        amount: 25_000,
        accountId: bca.id,
        categoryId: makan.id,
      }),
    ).toThrow(/tanggal mulai/i);

    // Income with expense category
    expect(() =>
      createTransaction(db, {
        type: "income",
        occurredOn: "2026-12-06",
        amount: 100_000,
        accountId: bca.id,
        categoryId: makan.id,
      }),
    ).toThrow(/kategori pemasukan/i);

    // Expense with income category
    expect(() =>
      createTransaction(db, {
        type: "expense",
        occurredOn: "2026-12-06",
        amount: 25_000,
        accountId: bca.id,
        categoryId: uangSaku.id,
      }),
    ).toThrow(/kategori pengeluaran/i);
  });

  it("reconciles computed vs actual balance and posts adjustment to match", () => {
    const bca = createAccount(db, {
      name: "BCA",
      kind: "bank",
      openingBalance: 500_000,
      openingDate: "2026-12-01",
      aliases: "",
    });
    const makan = db
      .select()
      .from(schema.categories)
      .all()
      .find((c) => c.name === "Makan")!;

    createTransaction(db, {
      type: "expense",
      occurredOn: "2026-12-02",
      amount: 25_000,
      accountId: bca.id,
      categoryId: makan.id,
      note: "Makan siang",
    });

    const preview = reconcileAccount(db, bca.id, 470_000, "2026-12-05");
    expect(preview).toEqual({
      computed: 475_000,
      actual: 470_000,
      gap: -5_000,
    });

    postAdjustment(db, bca.id, preview.gap, "2026-12-05");

    const ledger = loadLedger(db);
    const ledgerBca = ledger.accounts.find((a) => a.id === bca.id)!;
    expect(balanceOf(ledgerBca, ledger.txns, "2026-12-05")).toBe(470_000);
  });

  it("deletes unused account and deactivates account with transactions", () => {
    const unused = createAccount(db, {
      name: "Tunai",
      kind: "cash",
      openingBalance: 0,
      openingDate: "2026-12-01",
      aliases: "",
    });
    const used = createAccount(db, {
      name: "BCA",
      kind: "bank",
      openingBalance: 100_000,
      openingDate: "2026-12-01",
      aliases: "",
    });
    const makan = db
      .select()
      .from(schema.categories)
      .all()
      .find((c) => c.name === "Makan")!;

    createTransaction(db, {
      type: "expense",
      occurredOn: "2026-12-02",
      amount: 10_000,
      accountId: used.id,
      categoryId: makan.id,
    });

    expect(deleteOrDeactivateAccount(db, unused.id)).toEqual({
      action: "deleted",
    });
    expect(deleteOrDeactivateAccount(db, used.id)).toEqual({
      action: "deactivated",
    });

    const remaining = db.select().from(schema.accounts).all();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(used.id);
    expect(remaining[0].active).toBe(false);
  });

  it("enforces category isFixed and dueDay rules and maps fields in loadLedger", () => {
    const kos = createCategory(db, {
      name: "Kos",
      kind: "expense",
      group: "needs",
      aliases: "kos, sewa",
      isFixed: true,
      dueDay: 15,
    });
    expect(kos.isFixed).toBe(true);
    expect(kos.dueDay).toBe(15);

    const wifi = createCategory(db, {
      name: "WiFi",
      kind: "expense",
      group: "needs",
      aliases: "",
      isFixed: true,
      dueDay: null,
    });
    expect(wifi.isFixed).toBe(true);
    expect(wifi.dueDay).toBeNull();

    // loadLedger maps isFixed, dueDay, and archived
    archiveCategory(db, wifi.id, true);
    const ledger = loadLedger(db);
    const ledgerKos = ledger.categories.find((c) => c.id === kos.id);
    const ledgerWifi = ledger.categories.find((c) => c.id === wifi.id);
    expect(ledgerKos).toMatchObject({
      isFixed: true,
      dueDay: 15,
      archived: false,
    });
    expect(ledgerWifi).toMatchObject({
      isFixed: true,
      dueDay: null,
      archived: true,
    });

    // isFixed only allowed for expense
    expect(() =>
      createCategory(db, {
        name: "Beasiswa Tetap",
        kind: "income",
        isFixed: true,
      }),
    ).toThrow(ServiceError);

    // dueDay only allowed when isFixed is true
    expect(() =>
      createCategory(db, {
        name: "Jajan",
        kind: "expense",
        group: "wants",
        isFixed: false,
        dueDay: 10,
      }),
    ).toThrow(ServiceError);

    // dueDay outside 1-31 rejected
    expect(() =>
      createCategory(db, {
        name: "Listrik 0",
        kind: "expense",
        group: "needs",
        isFixed: true,
        dueDay: 0,
      }),
    ).toThrow(ServiceError);
    expect(() =>
      createCategory(db, {
        name: "Listrik 32",
        kind: "expense",
        group: "needs",
        isFixed: true,
        dueDay: 32,
      }),
    ).toThrow(ServiceError);
    expect(() =>
      createCategory(db, {
        name: "Listrik Float",
        kind: "expense",
        group: "needs",
        isFixed: true,
        dueDay: 10.5,
      }),
    ).toThrow(ServiceError);

    // Switching off isFixed clears dueDay
    const updatedKos = updateCategory(db, kos.id, {
      name: "Kos",
      kind: "expense",
      group: "needs",
      aliases: "kos, sewa",
      isFixed: false,
    });
    expect(updatedKos.isFixed).toBe(false);
    expect(updatedKos.dueDay).toBeNull();
  });

  it("reads default settings, recreates missing row, and validates updateSettings", () => {
    expect(getSettings(db)).toEqual({
      monthlyAllowance: 3_000_000,
      savingsFloor: 1_000_000,
      allowanceCategoryId: null,
    });

    // Deleting row 1 causes getSettings to re-insert defaults
    db.delete(schema.appSettings).where(eq(schema.appSettings.id, 1)).run();
    expect(getSettings(db)).toEqual({
      monthlyAllowance: 3_000_000,
      savingsFloor: 1_000_000,
      allowanceCategoryId: null,
    });

    const cats = db.select().from(schema.categories).all();
    const makan = cats.find((c) => c.name === "Makan")!;
    const uangSaku = cats.find((c) => c.name === "Uang Saku")!;

    const updated = updateSettings(db, {
      monthlyAllowance: 4_500_000,
      savingsFloor: 1_500_000,
      allowanceCategoryId: uangSaku.id,
    });
    expect(updated).toEqual({
      monthlyAllowance: 4_500_000,
      savingsFloor: 1_500_000,
      allowanceCategoryId: uangSaku.id,
    });
    expect(getSettings(db)).toEqual(updated);

    // Can clear allowanceCategoryId back to null and set floor to 0
    expect(
      updateSettings(db, {
        monthlyAllowance: 0,
        savingsFloor: 0,
        allowanceCategoryId: null,
      }),
    ).toEqual({
      monthlyAllowance: 0,
      savingsFloor: 0,
      allowanceCategoryId: null,
    });

    // Rejects negative or non-integer values
    expect(() =>
      updateSettings(db, {
        monthlyAllowance: -100,
        savingsFloor: 0,
        allowanceCategoryId: null,
      }),
    ).toThrow(ServiceError);
    expect(() =>
      updateSettings(db, {
        monthlyAllowance: 3_000_000,
        savingsFloor: -1,
        allowanceCategoryId: null,
      }),
    ).toThrow(ServiceError);
    expect(() =>
      updateSettings(db, {
        monthlyAllowance: 1000.5,
        savingsFloor: 0,
        allowanceCategoryId: null,
      }),
    ).toThrow(ServiceError);

    // Rejects expense category, non-existent category, and archived income category
    expect(() =>
      updateSettings(db, {
        monthlyAllowance: 3_000_000,
        savingsFloor: 1_000_000,
        allowanceCategoryId: makan.id,
      }),
    ).toThrow(ServiceError);
    expect(() =>
      updateSettings(db, {
        monthlyAllowance: 3_000_000,
        savingsFloor: 1_000_000,
        allowanceCategoryId: 99_999,
      }),
    ).toThrow(ServiceError);

    archiveCategory(db, uangSaku.id, true);
    expect(() =>
      updateSettings(db, {
        monthlyAllowance: 3_000_000,
        savingsFloor: 1_000_000,
        allowanceCategoryId: uangSaku.id,
      }),
    ).toThrow(ServiceError);
  });

  it("tracks reviewedAt for web vs telegram (including fee child), markReviewed, countUnreviewed, listUnreviewed, and reviewDatesJakarta", () => {
    const bca = createAccount(db, {
      name: "BCA",
      kind: "bank",
      openingBalance: 2_000_000,
      openingDate: "2026-12-01",
      aliases: "",
    });
    const gopay = createAccount(db, {
      name: "GoPay",
      kind: "ewallet",
      openingBalance: 0,
      openingDate: "2026-12-01",
      aliases: "",
    });
    const makan = db
      .select()
      .from(schema.categories)
      .all()
      .find((c) => c.name === "Makan")!;

    // Web transfer + fee child -> both checked
    const webTransfer = createTransaction(
      db,
      {
        type: "transfer",
        occurredOn: "2026-12-10",
        amount: 200_000,
        accountId: bca.id,
        toAccountId: gopay.id,
        categoryId: null,
        note: "Web topup",
        source: "web",
      },
      { fee: 1_000 },
    );
    expect(webTransfer.reviewedAt).not.toBeNull();
    const webFeeChild = db
      .select()
      .from(schema.transactions)
      .where(eq(schema.transactions.parentId, webTransfer.id))
      .get();
    expect(webFeeChild?.reviewedAt).toBe(webTransfer.reviewedAt);

    // Telegram transfer + fee child -> both unchecked
    const tgTransfer = createTransaction(
      db,
      {
        type: "transfer",
        occurredOn: "2026-12-11",
        amount: 100_000,
        accountId: bca.id,
        toAccountId: gopay.id,
        categoryId: null,
        note: "TG topup",
        source: "telegram",
      },
      { fee: 2_500 },
    );
    expect(tgTransfer.reviewedAt).toBeNull();
    const tgFeeChild = db
      .select()
      .from(schema.transactions)
      .where(eq(schema.transactions.parentId, tgTransfer.id))
      .get();
    expect(tgFeeChild?.reviewedAt).toBeNull();

    // Two more telegram expenses
    const tgExp1 = createTransaction(db, {
      type: "expense",
      occurredOn: "2026-12-10",
      amount: 25_000,
      accountId: gopay.id,
      categoryId: makan.id,
      note: "Bakso",
      source: "telegram",
    });
    const tgExp2 = createTransaction(db, {
      type: "expense",
      occurredOn: "2026-12-12",
      amount: 18_000,
      accountId: gopay.id,
      categoryId: makan.id,
      note: "Kopi",
      source: "telegram",
    });

    // countUnreviewed counts parent rows only (3 telegram parents, not the fee child)
    expect(countUnreviewed(db)).toBe(3);

    // listUnreviewed returns newest first, parent rows only, with account/category names and fee
    const top2 = listUnreviewed(db, 2);
    expect(top2).toHaveLength(2);
    expect(top2[0]).toMatchObject({
      id: tgExp2.id,
      accountName: "GoPay",
      categoryName: "Makan",
      note: "Kopi",
      fee: 0,
    });
    expect(top2[1]).toMatchObject({
      id: tgTransfer.id,
      accountName: "BCA",
      toAccountName: "GoPay",
      categoryName: null,
      fee: 2_500,
    });

    // markReviewed by ids (empty array -> 0)
    expect(markReviewed(db, [])).toBe(0);

    // markReviewed by specific id stamps parent and its fee child, returns 1
    expect(markReviewed(db, [tgTransfer.id])).toBe(1);
    expect(markReviewed(db, [tgTransfer.id])).toBe(0);
    expect(countUnreviewed(db)).toBe(2);
    const updatedTgFeeChild = db
      .select()
      .from(schema.transactions)
      .where(eq(schema.transactions.parentId, tgTransfer.id))
      .get();
    expect(updatedTgFeeChild?.reviewedAt).not.toBeNull();

    // markReviewed all stamps remaining 2 unchecked rows
    expect(markReviewed(db)).toBe(2);
    expect(countUnreviewed(db)).toBe(0);
    expect(listUnreviewed(db, 10)).toEqual([]);

    // reviewDatesJakarta converts UTC timestamps to Asia/Jakarta (+7h) distinct dates
    db.update(schema.transactions)
      .set({ reviewedAt: "2026-12-11 18:30:00" })
      .where(eq(schema.transactions.id, tgExp1.id))
      .run();
    db.update(schema.transactions)
      .set({ reviewedAt: "2026-12-12 05:00:00" })
      .where(eq(schema.transactions.id, tgExp2.id))
      .run();
    db.update(schema.transactions)
      .set({ reviewedAt: "2026-12-11 16:59:59" })
      .where(eq(schema.transactions.id, webTransfer.id))
      .run();
    db.update(schema.transactions)
      .set({ reviewedAt: null })
      .where(eq(schema.transactions.id, webFeeChild!.id))
      .run();
    db.update(schema.transactions)
      .set({ reviewedAt: "2026-12-11 16:59:59" })
      .where(eq(schema.transactions.id, tgTransfer.id))
      .run();
    db.update(schema.transactions)
      .set({ reviewedAt: "2026-12-11 18:30:00" })
      .where(eq(schema.transactions.id, updatedTgFeeChild!.id))
      .run();

    // 2026-12-11 16:59:59 UTC -> 2026-12-11 23:59:59 WIB (2026-12-11)
    // 2026-12-11 18:30:00 UTC -> 2026-12-12 01:30:00 WIB (2026-12-12)
    // 2026-12-12 05:00:00 UTC -> 2026-12-12 12:00:00 WIB (2026-12-12)
    expect(reviewDatesJakarta(db)).toEqual(["2026-12-11", "2026-12-12"]);
  });
});
