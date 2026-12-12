import type { TxnType } from "./ledger";
import { monthOf } from "./money";

export type TransactionFilter =
  | "all"
  | "harian"
  | "tetap"
  | "masuk"
  | "transfer"
  | "belum";

export interface FilterableTransaction {
  type: TxnType;
  amount: number;
  categoryId: number | null;
  fee: number;
  reviewedAt: string | null;
}

export interface MonthTransactionSummary {
  harian: number;
  tetap: number;
  masuk: number;
  transfer: number;
}

export type ReviewDotState = "stamped" | "unstamped";

const VALID_FILTERS: ReadonlySet<string> = new Set<TransactionFilter>([
  "all",
  "harian",
  "tetap",
  "masuk",
  "transfer",
  "belum",
]);

export function parseTransactionFilter(
  raw?: string | string[],
): TransactionFilter {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) {
    return "all";
  }
  if (value === "unreviewed") {
    return "belum";
  }
  return VALID_FILTERS.has(value) ? (value as TransactionFilter) : "all";
}

export function isFixedTransaction(
  txn: Pick<FilterableTransaction, "type" | "categoryId">,
  fixedCategoryIds: ReadonlySet<number>,
): boolean {
  return (
    (txn.type === "expense" || txn.type === "refund") &&
    txn.categoryId !== null &&
    fixedCategoryIds.has(txn.categoryId)
  );
}

export function isFlexibleTransaction(
  txn: Pick<FilterableTransaction, "type" | "categoryId">,
  fixedCategoryIds: ReadonlySet<number>,
): boolean {
  return (
    (txn.type === "expense" || txn.type === "refund") &&
    txn.categoryId !== null &&
    !fixedCategoryIds.has(txn.categoryId)
  );
}

export function filterTransactions<T extends FilterableTransaction>(
  txns: readonly T[],
  filter: TransactionFilter,
  fixedCategoryIds: ReadonlySet<number>,
): T[] {
  if (filter === "all") {
    return [...txns];
  }

  return txns.filter((txn) => {
    switch (filter) {
      case "harian":
        return isFlexibleTransaction(txn, fixedCategoryIds);
      case "tetap":
        return isFixedTransaction(txn, fixedCategoryIds);
      case "masuk":
        return txn.type === "income";
      case "transfer":
        return txn.type === "transfer" || txn.type === "adjustment";
      case "belum":
        return txn.reviewedAt === null;
    }
  });
}

export function summarizeMonthTransactions(
  txns: readonly FilterableTransaction[],
  fixedCategoryIds: ReadonlySet<number>,
): MonthTransactionSummary {
  let harian = 0;
  let tetap = 0;
  let masuk = 0;
  let transfer = 0;

  for (const txn of txns) {
    switch (txn.type) {
      case "expense":
        if (isFixedTransaction(txn, fixedCategoryIds)) {
          tetap += txn.amount;
        } else if (isFlexibleTransaction(txn, fixedCategoryIds)) {
          harian += txn.amount;
        }
        break;
      case "refund":
        if (isFixedTransaction(txn, fixedCategoryIds)) {
          tetap -= txn.amount;
        } else if (isFlexibleTransaction(txn, fixedCategoryIds)) {
          harian -= txn.amount;
        }
        break;
      case "income":
        masuk += txn.amount;
        break;
      case "transfer":
        transfer += txn.amount;
        if (txn.fee > 0) {
          harian += txn.fee;
        }
        break;
      case "adjustment":
        break;
    }
  }

  return { harian, tetap, masuk, transfer };
}

function shiftCalendarDate(dateStr: string, deltaDays: number): string {
  const year = Number(dateStr.slice(0, 4));
  const monthIdx = Number(dateStr.slice(5, 7)) - 1;
  const day = Number(dateStr.slice(8, 10));
  const d = new Date(Date.UTC(year, monthIdx, day + deltaDays));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function utcDayOfWeek(dateStr: string): number {
  const year = Number(dateStr.slice(0, 4));
  const monthIdx = Number(dateStr.slice(5, 7)) - 1;
  const day = Number(dateStr.slice(8, 10));
  return new Date(Date.UTC(year, monthIdx, day)).getUTCDay();
}

export function currentWeekDatesInMonth(
  today: string,
  month: string,
): string[] {
  const sundayOffset = -utcDayOfWeek(today);
  const result: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const date = shiftCalendarDate(today, sundayOffset + i);
    if (monthOf(date) === month) {
      result.push(date);
    }
  }
  return result;
}

export function buildReviewDots(
  recentTxns: readonly { occurredOn: string; reviewedAt: string | null }[],
  today: string,
  totalUnreviewedCount: number,
  maxDots = 7,
): ReviewDotState[] {
  const windowStart = shiftCalendarDate(today, -6);
  let recentStamped = 0;
  let recentUnstamped = 0;

  for (const txn of recentTxns) {
    if (txn.occurredOn < windowStart || txn.occurredOn > today) {
      continue;
    }
    if (txn.reviewedAt === null) {
      recentUnstamped += 1;
    } else {
      recentStamped += 1;
    }
  }

  const unstampedCount = Math.min(
    maxDots,
    Math.max(recentUnstamped, Math.max(0, totalUnreviewedCount)),
  );
  const stampedCount = Math.min(maxDots - unstampedCount, recentStamped);

  return [
    ...Array<ReviewDotState>(stampedCount).fill("stamped"),
    ...Array<ReviewDotState>(unstampedCount).fill("unstamped"),
  ];
}

export function buildTransactionsHref(opts: {
  month: string;
  filter?: TransactionFilter;
  accountId?: number;
}): string {
  const params = new URLSearchParams();
  params.set("m", opts.month);
  if (opts.filter && opts.filter !== "all") {
    params.set("f", opts.filter);
  }
  if (opts.accountId !== undefined) {
    params.set("account", String(opts.accountId));
  }
  return `/transactions?${params.toString()}`;
}
