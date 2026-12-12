import { shiftMonth } from "@/lib/dates";
import { lastDayOfMonth, type PeriodComparison } from "@/lib/ledger";
import { formatRb, monthOf } from "@/lib/money";
import {
  dayNumberOf,
  formatPlainIDR,
  shortMonthNameId,
} from "./format";

function TriangleUpIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 8 8"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 1L7.5 7H0.5Z" fill="currentColor" />
    </svg>
  );
}

function TriangleDownIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 8 8"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 7L0.5 1H7.5Z" fill="currentColor" />
    </svg>
  );
}

function isSpike(item: PeriodComparison): boolean {
  return (
    (item.previous > 0 && item.delta * 5 > item.previous) ||
    (item.previous === 0 && item.current > 0)
  );
}

export interface CategoryCompareProps {
  month: string;
  today: string;
  items: readonly PeriodComparison[];
}

export function CategoryCompare({
  month,
  today,
  items,
}: CategoryCompareProps) {
  const prevMonth = shiftMonth(month, -1);
  const prevShortMonth = shortMonthNameId(prevMonth);

  const currentCutoff =
    month === monthOf(today)
      ? dayNumberOf(today)
      : dayNumberOf(lastDayOfMonth(month));
  const prevCutoff = Math.min(
    currentCutoff,
    dayNumberOf(lastDayOfMonth(prevMonth)),
  );
  const periodLabel = `1–${prevCutoff} ${prevShortMonth}`;

  let total = 0;
  let prevTotal = 0;
  let maxVal = 0;
  for (const item of items) {
    total += item.current;
    prevTotal += item.previous;
    if (item.current > maxVal) {
      maxVal = item.current;
    }
    if (item.previous > maxVal) {
      maxVal = item.previous;
    }
  }

  // Largest positive and negative deltas for the laptop summary sentence
  let topUp: PeriodComparison | null = null;
  let topDown: PeriodComparison | null = null;
  for (const item of items) {
    if (formatRb(item.current) === formatRb(item.previous)) {
      continue;
    }
    if (item.delta >= 1_000 && (topUp === null || item.delta > topUp.delta)) {
      topUp = item;
    }
    if (
      item.delta <= -1_000 &&
      (topDown === null || item.delta < topDown.delta)
    ) {
      topDown = item;
    }
  }

  return (
    <section
      id="harian"
      aria-labelledby="category-compare-heading"
      className="scroll-mt-4"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="category-compare-heading"
          className="inline-flex items-center gap-2 font-display text-[17px] leading-tight font-extrabold tracking-[-0.01em] text-violet"
        >
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-violet"
          />
          <span>Belanja harian</span>
        </h2>

        <p className="text-xs font-medium tabular-nums text-mute">
          {formatRb(total)} · {periodLabel} {formatRb(prevTotal)}
        </p>
      </div>

      {items.length === 0 ? (
        <p className="border-t border-rule py-4 text-sm text-mute">
          Belum ada belanja harian di periode ini.
        </p>
      ) : (
        <ul className="divide-y divide-rule border-t border-b border-rule">
          {items.map((item) => {
            const high = isSpike(item);
            const barPct =
              maxVal > 0 && item.current > 0
                ? Math.min(100, Math.round((item.current * 100) / maxVal))
                : 0;
            const prevPct =
              maxVal > 0 && item.previous > 0
                ? Math.min(100, Math.round((item.previous * 100) / maxVal))
                : 0;
            const sameRounded =
              formatRb(item.current) === formatRb(item.previous);
            const isUp = item.delta > 0;
            const prevLabel = `${prevShortMonth} ${formatRb(item.previous)}`;

            const deltaNode = sameRounded ? (
              <span className="text-xs text-mute">
                sama kayak {prevShortMonth}
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 text-xs tabular-nums ${
                  high ? "font-bold text-jebol-ink" : "text-mute"
                }`}
              >
                {isUp ? (
                  <TriangleUpIcon className="h-2 w-2 shrink-0" />
                ) : (
                  <TriangleDownIcon className="h-2 w-2 shrink-0" />
                )}
                <span>
                  {formatRb(Math.abs(item.delta))} vs {prevShortMonth}
                </span>
              </span>
            );

            const barNode = (
              <div className="relative h-2 w-full rounded-full bg-rule">
                {barPct > 0 ? (
                  <div
                    className={`h-full rounded-full ${
                      high ? "bg-jebol" : "bg-violet"
                    }`}
                    style={{ width: `${barPct}%` }}
                  />
                ) : null}
                {item.previous > 0 ? (
                  <div
                    aria-hidden="true"
                    className="absolute top-1/2 h-[14px] w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink"
                    style={{ left: `${prevPct}%` }}
                  />
                ) : null}
              </div>
            );

            return (
              <li key={item.categoryId} className="py-3">
                {/* Phone / narrow column layout */}
                <div className="flex flex-col gap-2 xl:hidden">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-base font-semibold text-ink">
                      {item.name}
                    </span>
                    <span
                      className={`num shrink-0 text-[15px] ${
                        high ? "text-jebol-ink" : "text-ink"
                      }`}
                    >
                      {formatPlainIDR(item.current)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">{barNode}</div>
                    <span className="shrink-0 text-xs tabular-nums text-mute">
                      {prevLabel}
                    </span>
                    <div className="shrink-0 text-right">{deltaNode}</div>
                  </div>
                </div>

                {/* Laptop layout: one line per category */}
                <div className="hidden xl:grid xl:grid-cols-[minmax(88px,112px)_minmax(0,1fr)_auto_auto_76px] xl:items-center xl:gap-3">
                  <span className="truncate text-base font-semibold text-ink">
                    {item.name}
                  </span>
                  <div className="min-w-0">{barNode}</div>
                  <span className="shrink-0 text-xs tabular-nums text-mute">
                    {prevLabel}
                  </span>
                  <div className="shrink-0 text-right">{deltaNode}</div>
                  <span
                    className={`num shrink-0 text-right text-[15px] ${
                      high ? "text-jebol-ink" : "text-ink"
                    }`}
                  >
                    {formatPlainIDR(item.current)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {topUp !== null || topDown !== null ? (
        <p className="mt-3 hidden text-sm text-mute lg:block">
          {topUp !== null && topDown !== null ? (
            <>
              <span className="font-semibold text-jebol-ink">
                {topUp.name} naik {formatRb(topUp.delta)} dari {periodLabel}
              </span>
              , tapi {topDown.name} turun {formatRb(-topDown.delta)}.
            </>
          ) : topUp !== null ? (
            <span className="font-semibold text-jebol-ink">
              {topUp.name} naik {formatRb(topUp.delta)} dari {periodLabel}.
            </span>
          ) : topDown !== null ? (
            <>
              {topDown.name} turun {formatRb(-topDown.delta)} dari {periodLabel}
              .
            </>
          ) : null}
        </p>
      ) : null}
    </section>
  );
}
