import Link from "next/link";
import { shortMonthYearId } from "@/components/ringkasan/format";
import { formatMonthId, shiftMonth } from "@/lib/dates";
import {
  buildTransactionsHref,
  type TransactionFilter,
} from "@/lib/transaction-filters";

export interface TransaksiMonthSwitcherProps {
  month: string;
  filter: TransactionFilter;
  accountId?: number;
}

export function TransaksiMonthSwitcher({
  month,
  filter,
  accountId,
}: TransaksiMonthSwitcherProps) {
  const prevMonth = shiftMonth(month, -1);
  const nextMonth = shiftMonth(month, 1);

  return (
    <nav
      aria-label="Pilih bulan"
      className="inline-flex items-center gap-0.5"
    >
      <Link
        href={buildTransactionsHref({ month: prevMonth, filter, accountId })}
        aria-label={`Bulan sebelumnya (${formatMonthId(prevMonth)})`}
        className="flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-rule/60"
      >
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <path d="M12.5 5L7.5 10L12.5 15" />
        </svg>
      </Link>
      <span className="px-1 font-display text-[14px] font-extrabold tracking-[-0.01em] text-ink lg:text-[15px]">
        {shortMonthYearId(month)}
      </span>
      <Link
        href={buildTransactionsHref({ month: nextMonth, filter, accountId })}
        aria-label={`Bulan berikutnya (${formatMonthId(nextMonth)})`}
        className="flex h-9 w-9 items-center justify-center rounded-full text-mute transition-colors hover:bg-rule/60 hover:text-ink"
      >
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <path d="M7.5 5L12.5 10L7.5 15" />
        </svg>
      </Link>
    </nav>
  );
}
