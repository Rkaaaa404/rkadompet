import Link from "next/link";
import { formatPlainIDR } from "@/components/ringkasan/format";
import {
  ASSET_CLASS_LABELS,
  type AssetClass,
  type InvestmentAllocationSummary,
} from "@/lib/ledger";
import { formatGainPct } from "@/lib/money";
import {
  daysBetweenCalendarDates,
  formatDayMonthId,
  formatSignedPlainIDR,
} from "./format";

export interface InvestmentAccountRef {
  id: number;
  name: string;
}

export interface InvestmentsCardProps {
  accounts: readonly InvestmentAccountRef[];
  totalValue: number;
  investedCost: number;
  allocation: InvestmentAllocationSummary;
  oldestSnapshotAccountId: number | null;
  today: string;
  className?: string;
}

const ASSET_CLASS_BAR_COLOR: Readonly<Record<AssetClass, string>> = {
  saham_us: "bg-violet",
  emas: "bg-pas",
  saham_id: "bg-slate",
  kripto: "bg-jebol",
  lainnya: "bg-faint",
};

export function InvestmentsCard({
  accounts,
  totalValue,
  investedCost,
  allocation,
  oldestSnapshotAccountId,
  today,
  className,
}: InvestmentsCardProps) {
  if (accounts.length === 0) {
    return null;
  }

  const currentYear = today.slice(0, 4);
  const titleSuffix = accounts.map((a) => a.name).join(", ");
  const gain = totalValue - investedCost;
  const gainPct = formatGainPct(gain, investedCost);
  const gainIsPositiveOrZero = gain >= 0;

  const latestDate = allocation.latestSnapshotDate;
  const daysSinceLatest =
    latestDate !== null ? daysBetweenCalendarDates(latestDate, today) : null;
  const needsUpdate =
    latestDate === null ||
    (daysSinceLatest !== null && daysSinceLatest >= 14);
  const updateTargetId = oldestSnapshotAccountId ?? accounts[0].id;

  return (
    <section
      aria-labelledby="investasi-heading"
      className={`rounded-2xl border border-rule bg-card p-5 ${className ?? ""}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="investasi-heading"
          className="font-display text-[17px] leading-tight font-extrabold tracking-[-0.01em] text-ink lg:text-[18px]"
        >
          Investasi · {titleSuffix}
        </h2>
        <span className="text-xs font-medium text-mute">
          {latestDate
            ? `nilai pasar per ${formatDayMonthId(latestDate, currentYear)}`
            : "belum ada nilai pasar"}
        </span>
      </div>

      <p className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
        <span className="num text-[28px] leading-none tracking-[-0.03em] text-ink lg:text-[32px]">
          {formatPlainIDR(totalValue)}
        </span>
        <span className="text-xs font-medium tabular-nums text-mute">
          modal {formatPlainIDR(investedCost)}
        </span>
      </p>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums ${
            gainIsPositiveOrZero
              ? "bg-hemat-tint text-hemat-ink"
              : "bg-jebol/15 text-jebol-ink"
          }`}
        >
          {formatSignedPlainIDR(gain)}
          {gainPct ? ` (${gainPct})` : ""}
        </span>
        <span className="text-xs text-mute">
          belum terealisasi, bukan pemasukan
        </span>
      </div>

      {allocation.byClass.length === 0 ? (
        <p className="mt-4 text-xs leading-relaxed text-mute">
          Belum ada rincian kelas aset. Update nilai pasar di halaman akun
          investasi.
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {allocation.byClass.map((item) => {
            const pct = Math.round(item.share * 100);
            const barWidth = Math.max(4, pct);
            const barColor = ASSET_CLASS_BAR_COLOR[item.assetClass];

            return (
              <li
                key={item.assetClass}
                className="grid grid-cols-[minmax(96px,120px)_minmax(0,1fr)_38px] items-center gap-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">
                    {ASSET_CLASS_LABELS[item.assetClass]}
                  </p>
                  <p className="text-xs tabular-nums text-mute">
                    {formatPlainIDR(item.value)}
                  </p>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-rule">
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                <span className="num text-right text-sm text-ink">
                  {pct}%
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {needsUpdate ? (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-dashed border-pas bg-sun-tint/40 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">Update nilai pasar</p>
            <p className="mt-0.5 text-xs font-bold text-pas-ink">
              {latestDate !== null && daysSinceLatest !== null
                ? `terakhir ${formatDayMonthId(latestDate, currentYear)} · ${daysSinceLatest} hari lalu`
                : "belum pernah diupdate"}
            </p>
          </div>
          <Link
            href={`/accounts/${updateTargetId}`}
            className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-full bg-violet px-4 py-1.5 text-xs font-bold text-on-violet transition-colors hover:bg-violet/90"
          >
            Update
          </Link>
        </div>
      ) : null}
    </section>
  );
}
