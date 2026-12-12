import { and, asc, desc, eq, inArray, isNotNull, isNull, like, or, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { accounts, categories, transactions, type Transaction } from "@/db/schema";
import type { CsvTransactionRow } from "@/lib/csv";
import { transactionInput, type TransactionInput } from "@/lib/validate";
import { ServiceError } from "./errors";

export interface TransactionOpts {
  fee?: number;
}

export interface TransactionListItem {
  id: number;
  occurredOn: string;
  type: Transaction["type"];
  amount: number;
  accountId: number;
  accountName: string;
  toAccountId: number | null;
  toAccountName: string | null;
  categoryId: number | null;
  categoryName: string | null;
  note: string;
  parentId: number | null;
  fee: number;
  reviewedAt: string | null;
  source: "web" | "telegram";
}

function validateFee(type: TransactionInput["type"], fee?: number): number {
  if (fee === undefined || fee === 0) {
    return 0;
  }
  if (type !== "transfer") {
    throw new ServiceError("Biaya admin hanya berlaku untuk transfer");
  }
  if (!Number.isSafeInteger(fee) || fee < 0) {
    throw new ServiceError("Biaya admin harus berupa angka bulat positif");
  }
  return fee;
}

const INVESTMENT_TRANSFER_ONLY_MSG =
  "Akun investasi hanya bisa menerima transfer. Catat perubahan nilai lewat Update nilai.";

function validateDomainRules(
  db: AppDatabase,
  parsed: TransactionInput,
  fee: number,
): { adminFeeCategoryId: number | null; feeAccountId: number } {
  const fromAccount = db
    .select()
    .from(accounts)
    .where(eq(accounts.id, parsed.accountId))
    .get();

  if (!fromAccount) {
    throw new ServiceError("Akun tidak ditemukan");
  }

  if (parsed.type !== "transfer" && fromAccount.kind === "investment") {
    throw new ServiceError(INVESTMENT_TRANSFER_ONLY_MSG);
  }

  if (parsed.occurredOn < fromAccount.openingDate) {
    throw new ServiceError(
      `Tanggal transaksi tidak boleh lebih awal dari tanggal mulai akun ${fromAccount.name} (${fromAccount.openingDate})`,
    );
  }

  if (parsed.type === "transfer") {
    const toAccount = db
      .select()
      .from(accounts)
      .where(eq(accounts.id, parsed.toAccountId))
      .get();

    if (!toAccount) {
      throw new ServiceError("Akun tujuan tidak ditemukan");
    }

    if (parsed.occurredOn < toAccount.openingDate) {
      throw new ServiceError(
        `Tanggal transaksi tidak boleh lebih awal dari tanggal mulai akun ${toAccount.name} (${toAccount.openingDate})`,
      );
    }

    if (fee > 0) {
      if (fromAccount.kind === "investment" && toAccount.kind === "investment") {
        throw new ServiceError(
          "Biaya transfer tidak bisa dibebankan ke akun investasi. Kosongkan biaya atau catat dari akun likuid.",
        );
      }

      const feeAccountId =
        fromAccount.kind === "investment" ? toAccount.id : fromAccount.id;

      const adminCat = db
        .select()
        .from(categories)
        .where(
          and(
            eq(categories.name, "Biaya Admin"),
            eq(categories.kind, "expense"),
          ),
        )
        .get();

      if (!adminCat) {
        throw new ServiceError(
          'Kategori "Biaya Admin" tidak ditemukan. Jalankan seed terlebih dahulu.',
        );
      }

      return { adminFeeCategoryId: adminCat.id, feeAccountId };
    }

    return { adminFeeCategoryId: null, feeAccountId: fromAccount.id };
  }

  if (
    parsed.type === "income" ||
    parsed.type === "expense" ||
    parsed.type === "refund"
  ) {
    const cat = db
      .select()
      .from(categories)
      .where(eq(categories.id, parsed.categoryId))
      .get();

    if (!cat) {
      throw new ServiceError("Kategori tidak ditemukan");
    }

    if (parsed.type === "income" && cat.kind !== "income") {
      throw new ServiceError("Pemasukan harus menggunakan kategori pemasukan");
    }

    if (
      (parsed.type === "expense" || parsed.type === "refund") &&
      cat.kind !== "expense"
    ) {
      throw new ServiceError(
        "Pengeluaran dan refund harus menggunakan kategori pengeluaran",
      );
    }
  }

  return { adminFeeCategoryId: null, feeAccountId: fromAccount.id };
}

export function createTransaction(
  db: AppDatabase,
  input: unknown,
  opts: TransactionOpts = {},
): Transaction {
  const result = transactionInput.safeParse(input);
  if (!result.success) {
    throw new ServiceError(
      result.error.issues[0]?.message ?? "Data transaksi tidak valid",
    );
  }

  const parsed = result.data;
  const fee = validateFee(parsed.type, opts.fee);
  const { adminFeeCategoryId, feeAccountId } = validateDomainRules(
    db,
    parsed,
    fee,
  );

  return db.transaction((tx) => {
    const reviewedAtValue =
      parsed.source === "web" ? sql`CURRENT_TIMESTAMP` : null;

    const [created] = tx
      .insert(transactions)
      .values({
        occurredOn: parsed.occurredOn,
        type: parsed.type,
        amount: parsed.amount,
        accountId: parsed.accountId,
        toAccountId: parsed.type === "transfer" ? parsed.toAccountId : null,
        categoryId:
          parsed.type === "income" ||
          parsed.type === "expense" ||
          parsed.type === "refund"
            ? parsed.categoryId
            : null,
        note: parsed.note,
        source: parsed.source,
        parentId: parsed.parentId ?? null,
        telegramUpdateId: parsed.telegramUpdateId ?? null,
        reviewedAt: reviewedAtValue,
      })
      .returning()
      .all();

    if (parsed.type === "transfer" && fee > 0 && adminFeeCategoryId !== null) {
      tx.insert(transactions)
        .values({
          occurredOn: parsed.occurredOn,
          type: "expense",
          amount: fee,
          accountId: feeAccountId,
          toAccountId: null,
          categoryId: adminFeeCategoryId,
          note: "Biaya transfer",
          source: parsed.source,
          parentId: created.id,
          reviewedAt: created.reviewedAt,
        })
        .run();
    }

    return created;
  });
}

export function updateTransaction(
  db: AppDatabase,
  id: number,
  input: unknown,
  opts: TransactionOpts = {},
): Transaction {
  const existing = db
    .select()
    .from(transactions)
    .where(eq(transactions.id, id))
    .get();

  if (!existing) {
    throw new ServiceError("Transaksi tidak ditemukan");
  }

  const result = transactionInput.safeParse(input);
  if (!result.success) {
    throw new ServiceError(
      result.error.issues[0]?.message ?? "Data transaksi tidak valid",
    );
  }

  const parsed = result.data;
  const fee = validateFee(parsed.type, opts.fee);
  const { adminFeeCategoryId, feeAccountId } = validateDomainRules(
    db,
    parsed,
    fee,
  );

  return db.transaction((tx) => {
    const [updated] = tx
      .update(transactions)
      .set({
        occurredOn: parsed.occurredOn,
        type: parsed.type,
        amount: parsed.amount,
        accountId: parsed.accountId,
        toAccountId: parsed.type === "transfer" ? parsed.toAccountId : null,
        categoryId:
          parsed.type === "income" ||
          parsed.type === "expense" ||
          parsed.type === "refund"
            ? parsed.categoryId
            : null,
        note: parsed.note,
      })
      .where(eq(transactions.id, id))
      .returning()
      .all();

    tx.delete(transactions).where(eq(transactions.parentId, id)).run();

    if (parsed.type === "transfer" && fee > 0 && adminFeeCategoryId !== null) {
      tx.insert(transactions)
        .values({
          occurredOn: parsed.occurredOn,
          type: "expense",
          amount: fee,
          accountId: feeAccountId,
          toAccountId: null,
          categoryId: adminFeeCategoryId,
          note: "Biaya transfer",
          source: parsed.source,
          parentId: id,
          reviewedAt: updated.reviewedAt,
        })
        .run();
    }

    return updated;
  });
}

export function deleteTransaction(db: AppDatabase, id: number): void {
  const existing = db
    .select({ id: transactions.id })
    .from(transactions)
    .where(eq(transactions.id, id))
    .get();

  if (!existing) {
    throw new ServiceError("Transaksi tidak ditemukan");
  }

  db.delete(transactions).where(eq(transactions.id, id)).run();
}

export function getTransactionById(
  db: AppDatabase,
  id: number,
): (Transaction & { fee: number }) | undefined {
  const row = db
    .select()
    .from(transactions)
    .where(eq(transactions.id, id))
    .get();

  if (!row) {
    return undefined;
  }

  let fee = 0;
  if (row.type === "transfer") {
    const child = db
      .select({ amount: transactions.amount })
      .from(transactions)
      .where(eq(transactions.parentId, row.id))
      .get();
    fee = child?.amount ?? 0;
  }

  return { ...row, fee };
}

function hydrateTransactionListItems(
  db: AppDatabase,
  rows: Transaction[],
): TransactionListItem[] {
  if (rows.length === 0) {
    return [];
  }

  const accountMap = new Map(
    db
      .select({ id: accounts.id, name: accounts.name })
      .from(accounts)
      .all()
      .map((a) => [a.id, a.name]),
  );

  const categoryMap = new Map(
    db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .all()
      .map((c) => [c.id, c.name]),
  );

  const childRows = db
    .select({
      parentId: transactions.parentId,
      amount: transactions.amount,
    })
    .from(transactions)
    .all();

  const feeByParent = new Map<number, number>();
  for (const child of childRows) {
    if (child.parentId !== null) {
      feeByParent.set(
        child.parentId,
        (feeByParent.get(child.parentId) ?? 0) + child.amount,
      );
    }
  }

  return rows.map((row) => ({
    id: row.id,
    occurredOn: row.occurredOn,
    type: row.type,
    amount: row.amount,
    accountId: row.accountId,
    accountName: accountMap.get(row.accountId) ?? `#${row.accountId}`,
    toAccountId: row.toAccountId,
    toAccountName:
      row.toAccountId !== null
        ? (accountMap.get(row.toAccountId) ?? `#${row.toAccountId}`)
        : null,
    categoryId: row.categoryId,
    categoryName:
      row.categoryId !== null
        ? (categoryMap.get(row.categoryId) ?? `#${row.categoryId}`)
        : null,
    note: row.note,
    parentId: row.parentId,
    fee: row.type === "transfer" ? (feeByParent.get(row.id) ?? 0) : 0,
    reviewedAt: row.reviewedAt,
    source: row.source,
  }));
}

export function listTransactions(
  db: AppDatabase,
  filters: { month?: string; accountId?: number; limit?: number } = {},
): TransactionListItem[] {
  const conditions = [isNull(transactions.parentId)];

  if (filters.month) {
    conditions.push(like(transactions.occurredOn, `${filters.month}-%`));
  }

  if (filters.accountId !== undefined) {
    conditions.push(
      or(
        eq(transactions.accountId, filters.accountId),
        eq(transactions.toAccountId, filters.accountId),
      )!,
    );
  }

  const baseQuery = db
    .select()
    .from(transactions)
    .where(and(...conditions))
    .orderBy(desc(transactions.occurredOn), desc(transactions.id));

  const rows =
    filters.limit !== undefined
      ? baseQuery.limit(filters.limit).all()
      : baseQuery.all();

  return hydrateTransactionListItems(db, rows);
}

export function markReviewed(db: AppDatabase, ids?: number[]): number {
  if (ids !== undefined) {
    if (ids.length === 0) {
      return 0;
    }
    return db.transaction((tx) => {
      const res = tx
        .update(transactions)
        .set({ reviewedAt: sql`CURRENT_TIMESTAMP` })
        .where(
          and(isNull(transactions.reviewedAt), inArray(transactions.id, ids)),
        )
        .run();
      tx.update(transactions)
        .set({ reviewedAt: sql`CURRENT_TIMESTAMP` })
        .where(
          and(
            isNull(transactions.reviewedAt),
            inArray(transactions.parentId, ids),
          ),
        )
        .run();
      return res.changes;
    });
  }

  const res = db
    .update(transactions)
    .set({ reviewedAt: sql`CURRENT_TIMESTAMP` })
    .where(isNull(transactions.reviewedAt))
    .run();
  return res.changes;
}

export function countUnreviewed(db: AppDatabase): number {
  const row = db
    .select({ cnt: sql<number>`count(*)` })
    .from(transactions)
    .where(and(isNull(transactions.reviewedAt), isNull(transactions.parentId)))
    .get();
  return row?.cnt ?? 0;
}

export function listUnreviewed(
  db: AppDatabase,
  limit?: number,
): TransactionListItem[] {
  const baseQuery = db
    .select()
    .from(transactions)
    .where(and(isNull(transactions.parentId), isNull(transactions.reviewedAt)))
    .orderBy(desc(transactions.occurredOn), desc(transactions.id));

  const rows =
    limit !== undefined ? baseQuery.limit(limit).all() : baseQuery.all();

  return hydrateTransactionListItems(db, rows);
}

export function reviewDatesJakarta(db: AppDatabase): string[] {
  const jakartaDate = sql<string>`date(${transactions.reviewedAt}, '+7 hours')`;
  const rows = db
    .selectDistinct({ date: jakartaDate })
    .from(transactions)
    .where(isNotNull(transactions.reviewedAt))
    .orderBy(asc(jakartaDate))
    .all();
  return rows.map((r) => r.date).filter((d): d is string => d !== null);
}

export function listAllTransactionsForExport(
  db: AppDatabase,
): CsvTransactionRow[] {
  const rows = db
    .select()
    .from(transactions)
    .orderBy(desc(transactions.occurredOn), desc(transactions.id))
    .all();

  const accountMap = new Map(
    db
      .select({ id: accounts.id, name: accounts.name })
      .from(accounts)
      .all()
      .map((a) => [a.id, a.name]),
  );

  const categoryMap = new Map(
    db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .all()
      .map((c) => [c.id, c.name]),
  );

  return rows.map((row) => ({
    tanggal: row.occurredOn,
    jenis: row.type,
    jumlah: row.amount,
    akun: accountMap.get(row.accountId) ?? "",
    ke_akun:
      row.toAccountId !== null ? (accountMap.get(row.toAccountId) ?? "") : "",
    kategori:
      row.categoryId !== null ? (categoryMap.get(row.categoryId) ?? "") : "",
    catatan: row.note,
    parent_id: row.parentId,
  }));
}
