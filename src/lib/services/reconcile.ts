import type { AppDatabase } from "@/db";
import { transactions, type Transaction } from "@/db/schema";
import { isValidCalendarDate } from "@/lib/dates";
import { balanceOf } from "@/lib/ledger";
import { ServiceError } from "./errors";
import { loadLedger } from "./ledger-data";

export interface ReconcileResult {
  computed: number;
  actual: number;
  gap: number;
}

export function reconcileAccount(
  db: AppDatabase,
  accountId: number,
  actualBalance: number,
  date: string,
): ReconcileResult {
  if (!Number.isSafeInteger(actualBalance)) {
    throw new ServiceError("Saldo aktual harus berupa bilangan bulat");
  }
  if (!isValidCalendarDate(date)) {
    throw new ServiceError("Tanggal rekonsiliasi tidak valid");
  }

  const ledger = loadLedger(db);
  const account = ledger.accounts.find((a) => a.id === accountId);
  if (!account) {
    throw new ServiceError("Akun tidak ditemukan");
  }
  if (account.kind === "investment") {
    throw new ServiceError(
      "Akun investasi tidak menggunakan rekonsiliasi saldo. Catat perubahan nilai lewat Update nilai.",
    );
  }

  if (date < account.openingDate) {
    throw new ServiceError(
      `Tanggal rekonsiliasi tidak boleh lebih awal dari tanggal mulai akun (${account.openingDate})`,
    );
  }

  const computed = balanceOf(account, ledger.txns, date);
  const gap = actualBalance - computed;

  return {
    computed,
    actual: actualBalance,
    gap,
  };
}

export function postAdjustment(
  db: AppDatabase,
  accountId: number,
  gap: number,
  date: string,
): Transaction | null {
  if (!Number.isSafeInteger(gap)) {
    throw new ServiceError("Selisih harus berupa bilangan bulat");
  }
  if (gap === 0) {
    return null;
  }
  if (!isValidCalendarDate(date)) {
    throw new ServiceError("Tanggal penyesuaian tidak valid");
  }

  const ledger = loadLedger(db);
  const account = ledger.accounts.find((a) => a.id === accountId);
  if (!account) {
    throw new ServiceError("Akun tidak ditemukan");
  }
  if (account.kind === "investment") {
    throw new ServiceError(
      "Akun investasi tidak menggunakan rekonsiliasi saldo. Catat perubahan nilai lewat Update nilai.",
    );
  }

  if (date < account.openingDate) {
    throw new ServiceError(
      `Tanggal penyesuaian tidak boleh lebih awal dari tanggal mulai akun (${account.openingDate})`,
    );
  }

  const [created] = db
    .insert(transactions)
    .values({
      occurredOn: date,
      type: "adjustment",
      amount: gap,
      accountId,
      toAccountId: null,
      categoryId: null,
      note: "Penyesuaian saldo",
      source: "web",
    })
    .returning()
    .all();

  return created;
}
