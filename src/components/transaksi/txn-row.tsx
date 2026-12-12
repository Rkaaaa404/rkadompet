import Link from "next/link";
import { formatAbsPlainIDR } from "@/components/ringkasan/format";
import { formatRb } from "@/lib/money";
import type { TransactionListItem } from "@/lib/services/transactions";
import { isFixedTransaction } from "@/lib/transaction-filters";
import { StampButton } from "./stamp-button";

export interface TxnRowProps {
  txn: TransactionListItem;
  fixedCategoryIds: ReadonlySet<number>;
}

function SmallRightArrowIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3 w-3 shrink-0"
      aria-hidden="true"
    >
      <path d="M3 8h10" />
      <path d="M9.5 4.5L13 8l-3.5 3.5" />
    </svg>
  );
}

function TransferArrowsIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5 shrink-0"
      aria-hidden="true"
    >
      <path d="M2.5 5.5h11" />
      <path d="M10.5 3l3 2.5-3 2.5" />
      <path d="M13.5 10.5h-11" />
      <path d="M5.5 8l-3 2.5 3 2.5" />
    </svg>
  );
}

export function TxnRow({ txn, fixedCategoryIds }: TxnRowProps) {
  const isFixed = isFixedTransaction(txn, fixedCategoryIds);
  const isTransfer = txn.type === "transfer";
  const isIncome = txn.type === "income";
  const isRefund = txn.type === "refund";
  const isAdjustment = txn.type === "adjustment";

  let pillClass = "bg-violet";
  if (isFixed) {
    pillClass = "bg-slate";
  } else if (isIncome) {
    pillClass = "bg-hemat";
  } else if (isTransfer || isAdjustment) {
    pillClass = "bg-faint";
  }

  const title =
    txn.note.trim() ||
    txn.categoryName ||
    (isTransfer
      ? "Transfer"
      : isAdjustment
        ? "Penyesuaian saldo"
        : "Transaksi");

  let amountColor = "text-ink";
  let amountText: string;
  if (txn.type === "expense") {
    amountText = `−${formatAbsPlainIDR(txn.amount)}`;
    amountColor = "text-ink";
  } else if (isIncome || isRefund) {
    amountText = `+${formatAbsPlainIDR(txn.amount)}`;
    amountColor = "text-hemat-ink";
  } else if (isTransfer) {
    amountText = formatAbsPlainIDR(txn.amount);
    amountColor = "text-mute";
  } else {
    amountText = `${txn.amount >= 0 ? "+" : "−"}${formatAbsPlainIDR(txn.amount)}`;
    amountColor = "text-mute";
  }

  return (
    <li className="border-b border-rule">
      <div className="flex min-h-[56px] items-center gap-2">
        <Link
          href={`/transactions/${txn.id}`}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2.5 pr-1 transition-colors hover:bg-card/60"
        >
          <span
            aria-hidden="true"
            className={`h-9 w-[3px] shrink-0 rounded-full ${pillClass}`}
          />

          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[15px] leading-snug font-bold text-ink">
              {title}
            </p>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-mute">
              {isTransfer ? (
                <>
                  <span className="truncate">{txn.accountName}</span>
                  <SmallRightArrowIcon />
                  <span className="truncate">
                    {txn.toAccountName ?? "akun lain"} · bukan pengeluaran
                  </span>
                </>
              ) : isAdjustment ? (
                <span className="truncate">
                  penyesuaian saldo · {txn.accountName}
                </span>
              ) : isRefund ? (
                <span className="truncate">
                  refund · {txn.categoryName ?? "Transaksi"}
                  {isFixed ? " · tetap" : ""}
                </span>
              ) : (
                <span className="truncate">
                  {[txn.categoryName, txn.accountName]
                    .filter(Boolean)
                    .join(" · ")}
                  {isFixed ? " · tetap" : ""}
                </span>
              )}
            </p>
          </div>

          <div className="shrink-0 text-right">
            <p
              className={`num inline-flex items-center justify-end gap-1 text-[17px] leading-tight ${amountColor}`}
            >
              {isTransfer ? <TransferArrowsIcon /> : null}
              <span>{amountText}</span>
            </p>
            {isTransfer && txn.fee > 0 ? (
              <p className="mt-0.5 text-[11px] font-medium tabular-nums text-mute">
                + biaya {formatRb(txn.fee)}
              </p>
            ) : null}
          </div>
        </Link>

        <StampButton txnId={txn.id} reviewed={txn.reviewedAt !== null} />
      </div>
    </li>
  );
}
