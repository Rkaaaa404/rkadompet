import {
  shortMonthNameId,
  shortMonthYearId,
} from "@/components/ringkasan/format";
import { Stamp } from "@/components/stamp";
import type { NetWorthHistoryPoint } from "@/lib/insights";
import type { WealthMilestone } from "@/lib/ledger";
import { formatIDR, formatRb } from "@/lib/money";

export interface HistoryChartProps {
  history: readonly NetWorthHistoryPoint[];
  milestones: readonly WealthMilestone[];
  currentMonth: string;
  className?: string;
}

const NICE_STEPS = [
  50_000, 100_000, 200_000, 250_000, 500_000, 1_000_000, 2_000_000, 2_500_000,
  5_000_000, 10_000_000, 20_000_000, 25_000_000, 50_000_000, 100_000_000,
  250_000_000, 500_000_000,
] as const;

function niceAxisTicks(
  dataMin: number,
  dataMax: number,
): { min: number; max: number; ticks: number[] } {
  const low = Math.min(0, dataMin);
  const high = Math.max(0, dataMax);

  if (low === 0 && high === 0) {
    return { min: 0, max: 1_000_000, ticks: [0, 500_000, 1_000_000] };
  }

  let chosenStep: number = NICE_STEPS[NICE_STEPS.length - 1];
  for (const step of NICE_STEPS) {
    const minTick = Math.floor(low / step);
    const maxTick = Math.ceil(high / step);
    const intervals = maxTick - minTick;
    if (intervals <= 4) {
      chosenStep = step;
      break;
    }
  }

  const minTick = Math.floor(low / chosenStep);
  let maxTick = Math.ceil(high / chosenStep);
  if (maxTick === minTick) {
    maxTick += 1;
  }

  const ticks: number[] = [];
  for (let i = minTick; i <= maxTick; i += 1) {
    ticks.push(i * chosenStep);
  }

  return {
    min: minTick * chosenStep,
    max: maxTick * chosenStep,
    ticks,
  };
}

export function HistoryChart({
  history,
  milestones,
  currentMonth,
  className,
}: HistoryChartProps) {
  const hasEnoughPoints = history.length >= 2;
  const hasInvestments = history.some((h) => h.investments !== 0);

  const SVG_W = 1000;
  const SVG_H = 1000;

  let dataMin = 0;
  let dataMax = 0;
  for (const h of history) {
    if (h.liquid < dataMin) dataMin = h.liquid;
    if (h.liquid > dataMax) dataMax = h.liquid;
    if (hasInvestments) {
      if (h.total < dataMin) dataMin = h.total;
      if (h.total > dataMax) dataMax = h.total;
    }
  }

  const axis = niceAxisTicks(dataMin, dataMax);
  const range = axis.max - axis.min;
  const toYPct = (val: number) =>
    (1 - (range > 0 ? (val - axis.min) / range : 0)) * 100;
  const toYSvg = (val: number) => (toYPct(val) / 100) * SVG_H;
  const yZeroSvg = toYSvg(0);

  const points = history.map((h, idx) => {
    const xPct =
      history.length > 1 ? (idx / (history.length - 1)) * 100 : 50;
    const xSvg = (xPct / 100) * SVG_W;
    const yLiquidPct = toYPct(h.liquid);
    const yTotalPct = toYPct(h.total);
    return {
      month: h.month,
      liquid: h.liquid,
      investments: h.investments,
      total: h.total,
      xPct,
      xSvg,
      yLiquidPct,
      yTotalPct,
      yLiquidSvg: (yLiquidPct / 100) * SVG_H,
      yTotalSvg: (yTotalPct / 100) * SVG_H,
    };
  });

  const pointByMonth = new Map(points.map((p) => [p.month, p]));

  // Liquid area: from 0 baseline to yLiquid
  const liquidLinePoints = points
    .map((p) => `${p.xSvg.toFixed(1)},${p.yLiquidSvg.toFixed(1)}`)
    .join(" ");
  const liquidAreaPoints =
    points.length >= 2
      ? [
          ...points.map((p) => `${p.xSvg.toFixed(1)},${p.yLiquidSvg.toFixed(1)}`),
          `${points[points.length - 1].xSvg.toFixed(1)},${yZeroSvg.toFixed(1)}`,
          `${points[0].xSvg.toFixed(1)},${yZeroSvg.toFixed(1)}`,
        ].join(" ")
      : "";

  // Investment area: stacked between yLiquid and yTotal (only when investments exist)
  const totalLinePoints = hasInvestments
    ? points
        .map((p) => `${p.xSvg.toFixed(1)},${p.yTotalSvg.toFixed(1)}`)
        .join(" ")
    : "";
  const investAreaPoints =
    hasInvestments && points.length >= 2
      ? [
          ...points.map((p) => `${p.xSvg.toFixed(1)},${p.yTotalSvg.toFixed(1)}`),
          ...[...points]
            .reverse()
            .map((p) => `${p.xSvg.toFixed(1)},${p.yLiquidSvg.toFixed(1)}`),
        ].join(" ")
      : "";

  const STAMP_SIZE = 44;
  const countPerMonth = new Map<string, number>();
  const windowMilestones = milestones
    .filter((m) => pointByMonth.has(m.month))
    .map((m) => {
      const pt = pointByMonth.get(m.month)!;
      const seenIndex = countPerMonth.get(m.month) ?? 0;
      countPerMonth.set(m.month, seenIndex + 1);

      return {
        key: `${m.month}-${m.threshold}`,
        month: m.month,
        threshold: m.threshold,
        pt,
        seenIndex,
        yTopPct: hasInvestments ? pt.yTotalPct : pt.yLiquidPct,
      };
    });

  const hasMilestones = windowMilestones.length > 0;
  const lastPoint = points[points.length - 1] ?? null;

  const plotPadClass = hasMilestones ? "pt-14 pb-2" : "pt-2 pb-2";
  const yInsetClass = hasMilestones ? "top-14 bottom-2" : "top-2 bottom-2";

  return (
    <section
      aria-labelledby="riwayat-heading"
      className={`lg:rounded-2xl lg:border lg:border-rule lg:bg-card lg:p-5 ${className ?? ""}`}
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="riwayat-heading"
          className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[22px]"
        >
          Riwayat 12 bulan
        </h2>

        <div className="flex items-center gap-3.5 text-xs font-semibold text-ink">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-hemat"
            />
            Likuid
          </span>
          {hasInvestments ? (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-violet"
              />
              Investasi
            </span>
          ) : null}
        </div>
      </div>

      {!hasEnoughPoints ? (
        <div className="rounded-xl border border-rule bg-card px-4 py-8 text-center text-sm text-mute lg:bg-paper/60">
          Riwayat muncul setelah 2 bulan.
        </div>
      ) : (
        <div
          role="figure"
          aria-label={
            hasInvestments
              ? `Grafik riwayat 12 bulan kekayaan likuid dan investasi dari ${shortMonthYearId(history[0].month)} sampai ${shortMonthYearId(history[history.length - 1].month)}`
              : `Grafik riwayat 12 bulan kekayaan likuid dari ${shortMonthYearId(history[0].month)} sampai ${shortMonthYearId(history[history.length - 1].month)}`
          }
          className="grid w-full grid-cols-[auto_minmax(0,1fr)] gap-x-2"
        >
          {/* Y-axis labels */}
          <div
            aria-hidden="true"
            className={`relative h-[220px] text-right lg:h-[260px] ${plotPadClass}`}
          >
            <div className="invisible flex flex-col text-[11px] leading-none tabular-nums lg:text-xs">
              {axis.ticks.map((tick) => (
                <span key={`sizer-${tick}`}>{formatRb(tick)}</span>
              ))}
            </div>
            <div
              className={`pointer-events-none absolute inset-x-0 ${yInsetClass}`}
            >
              {axis.ticks.map((tick) => {
                const yPct = toYPct(tick);
                return (
                  <span
                    key={`y-${tick}`}
                    style={{ top: `${yPct.toFixed(4)}%` }}
                    className="absolute right-0 -translate-y-1/2 whitespace-nowrap text-[11px] leading-none text-mute tabular-nums lg:text-xs"
                  >
                    {formatRb(tick)}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Plot canvas */}
          <div
            className={`relative h-[220px] pr-2 lg:h-[260px] ${plotPadClass}`}
          >
            <div className="relative h-full w-full">
              <svg
                aria-hidden="true"
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                preserveAspectRatio="none"
                className="block h-full w-full overflow-visible"
              >
                {/* Horizontal gridlines */}
                {axis.ticks.map((tick) => {
                  const y = toYSvg(tick);
                  const isZero = tick === 0;
                  return (
                    <line
                      key={`grid-${tick}`}
                      x1={0}
                      y1={y}
                      x2={SVG_W}
                      y2={y}
                      stroke={
                        isZero && axis.min < 0
                          ? "var(--color-faint)"
                          : "var(--color-rule)"
                      }
                      strokeWidth={isZero && axis.min < 0 ? 1.25 : 1}
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}

                {/* Liquid stacked fill (bottom layer) */}
                <polygon
                  points={liquidAreaPoints}
                  fill="var(--color-hemat)"
                  fillOpacity={0.18}
                />

                {/* Investment stacked fill (top layer) */}
                {hasInvestments ? (
                  <polygon
                    points={investAreaPoints}
                    fill="var(--color-violet)"
                    fillOpacity={0.18}
                  />
                ) : null}

                {/* Liquid stroke */}
                <polyline
                  fill="none"
                  stroke="var(--color-hemat)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  points={liquidLinePoints}
                />

                {/* Total (liquid + investments) stroke */}
                {hasInvestments ? (
                  <polyline
                    fill="none"
                    stroke="var(--color-violet)"
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    points={totalLinePoints}
                  />
                ) : null}
              </svg>

              {/* Accessible hover titles per month */}
              {points.map((pt) => {
                const yTopPct = hasInvestments ? pt.yTotalPct : pt.yLiquidPct;
                return (
                  <span
                    key={`hit-${pt.month}`}
                    style={{
                      left: `${pt.xPct.toFixed(4)}%`,
                      top: `${yTopPct.toFixed(4)}%`,
                    }}
                    title={
                      hasInvestments
                        ? `${shortMonthYearId(pt.month)} · Total ${formatIDR(pt.total)} (Likuid ${formatIDR(pt.liquid)}, Investasi ${formatIDR(pt.investments)})`
                        : `${shortMonthYearId(pt.month)} · Likuid ${formatIDR(pt.liquid)}`
                    }
                    className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  />
                );
              })}

              {/* Milestone dots & 44px HEMAT stamps */}
              {windowMilestones.map((m) => (
                <div key={m.key}>
                  <span
                    aria-hidden="true"
                    style={{
                      left: `${m.pt.xPct.toFixed(4)}%`,
                      top: `${m.yTopPct.toFixed(4)}%`,
                    }}
                    className={`pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-card ${
                      hasInvestments ? "border-violet" : "border-hemat"
                    }`}
                  />
                  <div
                    style={{
                      left: `clamp(0px, calc(${m.pt.xPct.toFixed(4)}% - ${STAMP_SIZE / 2}px + ${m.seenIndex * 18}px), calc(100% - ${STAMP_SIZE}px))`,
                      top: `clamp(-52px, calc(${m.yTopPct.toFixed(4)}% - ${STAMP_SIZE + 8}px - ${m.seenIndex * 10}px), calc(100% - ${STAMP_SIZE}px))`,
                    }}
                    className="pointer-events-none absolute"
                  >
                    <Stamp
                      kind="hemat"
                      size={STAMP_SIZE}
                      word="TEMBUS"
                      value={formatRb(m.threshold).toUpperCase()}
                      label={`Tembus ${formatRb(m.threshold)} di ${shortMonthYearId(m.month)}`}
                    />
                  </div>
                </div>
              ))}

              {/* Last point dot */}
              {lastPoint !== null ? (
                <span
                  aria-hidden="true"
                  style={{
                    left: `${lastPoint.xPct.toFixed(4)}%`,
                    top: `${(hasInvestments ? lastPoint.yTotalPct : lastPoint.yLiquidPct).toFixed(4)}%`,
                  }}
                  className={`pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card ${
                    hasInvestments ? "bg-violet" : "bg-hemat"
                  }`}
                />
              ) : null}
            </div>
          </div>

          {/* Empty corner under Y-axis */}
          <div aria-hidden="true" />

          {/* X-axis month labels */}
          <div className="relative mt-1 h-5 pr-2">
            <div className="relative h-full w-full">
              {points.map((pt, idx) => {
                const isCurrent = pt.month === currentMonth;
                const alignClass =
                  idx === 0
                    ? "translate-x-0"
                    : idx === points.length - 1
                      ? "-translate-x-full"
                      : "-translate-x-1/2";
                return (
                  <span
                    key={`x-${pt.month}`}
                    style={{ left: `${pt.xPct.toFixed(4)}%` }}
                    className={`absolute top-0 whitespace-nowrap text-[11px] leading-tight lg:text-xs ${alignClass} ${
                      isCurrent ? "font-bold text-ink" : "font-medium text-mute"
                    }`}
                  >
                    {shortMonthNameId(pt.month)}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
