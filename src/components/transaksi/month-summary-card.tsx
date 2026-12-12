import { formatMonthId } from "@/lib/dates";
import { formatIDR } from "@/lib/money";
import type { MonthTransactionSummary } from "@/lib/transaction-filters";

export interface MonthSummaryCardProps {
  month: string;
  summary: MonthTransactionSummary;
}

export function MonthSummaryCard({ month, summary }: MonthSummaryCardProps) {
  return (
    <section
      aria-labelledby="month-summary-heading"
      className="hidden rounded-2xl border border-rule bg-card p-5 lg:block"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2
          id="month-summary-heading"
          className="font-display text-[18px] leading-snug font-extrabold tracking-[-0.01em] text-ink"
        >
          Bulan ini
        </h2>
        <span className="text-xs font-medium text-mute">
          {formatMonthId(month)}
        </span>
      </div>

      <dl className="mt-3 divide-y divide-rule">
        <div className="flex items-center justify-between gap-3 py-2.5">
          <dt className="flex items-center gap-2 text-sm text-mute">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-violet"
            />
            <span>Keluar harian</span>
          </dt>
          <dd className="num text-right text-[15px] text-ink">
            {formatIDR(summary.harian)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3 py-2.5">
          <dt className="flex items-center gap-2 text-sm text-mute">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-slate"
            />
            <span>Tagihan tetap</span>
          </dt>
          <dd className="num text-right text-[15px] text-ink">
            {formatIDR(summary.tetap)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3 py-2.5">
          <dt className="flex items-center gap-2 text-sm text-mute">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-hemat"
            />
            <span>Masuk</span>
          </dt>
          <dd className="num text-right text-[15px] text-hemat-ink">
            {formatIDR(summary.masuk)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2.5">
          <dt className="flex items-center gap-2 text-sm text-mute">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-faint"
            />
            <span>Transfer</span>
          </dt>
          <dd className="num text-right text-[15px] text-mute">
            {formatIDR(summary.transfer)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
