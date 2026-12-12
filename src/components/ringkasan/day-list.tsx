import Link from "next/link";
import { Stamp, STAMP_WORD } from "@/components/stamp";
import type { AllowanceDay } from "@/lib/ledger";
import type { TransactionListItem } from "@/lib/services/transactions";
import {
  formatAbsPlainIDR,
  formatDayHeadingId,
  formatPlainIDR,
} from "./format";

export interface DayListProps {
  selectedDay: string | null;
  dayInfo: AllowanceDay | null;
  today: string;
  firstTxnDate: string | null;
  transactions: readonly TransactionListItem[];
  fixedCategoryIds: ReadonlySet<number>;
}

export function DayList({
  selectedDay,
  dayInfo,
  today,
  firstTxnDate,
  transactions,
  fixedCategoryIds,
}: DayListProps) {
  if (selectedDay === null) {
    return null;
  }

  const showStamp =
    dayInfo !== null &&
    dayInfo.stamp !== null &&
    selectedDay < today &&
    firstTxnDate !== null &&
    selectedDay >= firstTxnDate;

  const daySpent = dayInfo?.spent ?? 0;

  return (
    <section aria-labelledby="day-list-heading" className="pt-1">
      <div className="flex items-center justify-between gap-3 border-b border-rule pb-2.5">
        <h3
          id="day-list-heading"
          className="font-display text-[17px] leading-snug font-extrabold tracking-[-0.01em] text-ink"
        >
          {formatDayHeadingId(selectedDay)}
        </h3>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium tabular-nums text-mute">
            harian {formatPlainIDR(daySpent)}
          </span>
          {showStamp && dayInfo.stamp !== null ? (
            <Stamp
              kind={dayInfo.stamp}
              size={22}
              label={STAMP_WORD[dayInfo.stamp]}
            />
          ) : null}
        </div>
      </div>

      {transactions.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 py-4 text-sm text-mute">
          <span>Belum ada transaksi di hari ini.</span>
          <Link
            href="/transactions/new"
            className="font-semibold text-violet underline-offset-2 hover:underline"
          >
            Catat transaksi
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-rule">
          {transactions.map((txn) => {
            const isFixed =
              txn.categoryId !== null && fixedCategoryIds.has(txn.categoryId);
            const isTransfer = txn.type === "transfer";
            const isIncome = txn.type === "income";
            const isRefund = txn.type === "refund";
            const isAdjustment = txn.type === "adjustment";
            const isMutedRow = isFixed || isTransfer || isAdjustment;

            let pillColor = "bg-violet";
            if (isFixed) {
              pillColor = "bg-slate";
            } else if (isTransfer) {
              pillColor = "bg-faint";
            } else if (isIncome) {
              pillColor = "bg-hemat";
            } else if (isAdjustment) {
              pillColor = "bg-pas";
            }

            const title =
              txn.note.trim() ||
              txn.categoryName ||
              (isTransfer
                ? "Transfer"
                : isAdjustment
                  ? "Penyesuaian saldo"
                  : "Transaksi");

            let meta: string;
            if (isTransfer) {
              meta = `pindah ke ${txn.toAccountName ?? "akun lain"} · tidak dihitung`;
            } else if (isFixed) {
              const baseMeta = [txn.categoryName, txn.accountName]
                .filter(Boolean)
                .join(" · ");
              meta = baseMeta
                ? `${baseMeta} · tetap · tidak dihitung`
                : "tetap · tidak dihitung";
            } else if (isAdjustment) {
              meta = `${txn.accountName} · penyesuaian · tidak dihitung`;
            } else if (isRefund) {
              meta = [txn.categoryName, txn.accountName, "refund"]
                .filter(Boolean)
                .join(" · ");
            } else {
              meta = [txn.categoryName, txn.accountName]
                .filter(Boolean)
                .join(" · ");
            }

            let amountDisplay: string;
            let amountColor = "text-ink";
            if (txn.type === "expense") {
              amountDisplay = `−${formatAbsPlainIDR(txn.amount)}`;
              amountColor = isFixed ? "text-mute" : "text-ink";
            } else if (isIncome || isRefund) {
              amountDisplay = `+${formatAbsPlainIDR(txn.amount)}`;
              amountColor = "text-hemat-ink";
            } else if (isTransfer) {
              amountDisplay = formatAbsPlainIDR(txn.amount);
              amountColor = "text-mute";
            } else {
              amountDisplay = `${txn.amount >= 0 ? "+" : "−"}${formatAbsPlainIDR(txn.amount)}`;
              amountColor = "text-mute";
            }

            return (
              <li key={txn.id}>
                <Link
                  href={`/transactions/${txn.id}`}
                  className="flex items-center gap-3 py-2.5 transition-colors hover:bg-card/60"
                >
                  <span
                    aria-hidden="true"
                    className={`h-5 w-[3px] shrink-0 rounded-full ${pillColor}`}
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
                    <span
                      className={`truncate text-sm font-semibold ${
                        isMutedRow ? "text-mute" : "text-ink"
                      }`}
                    >
                      {title}
                    </span>
                    <span className="truncate text-xs text-mute lg:text-right">
                      {meta}
                    </span>
                  </div>
                  <span
                    className={`num shrink-0 text-right text-[14px] ${amountColor}`}
                  >
                    {amountDisplay}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
