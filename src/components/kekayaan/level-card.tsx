import { shortMonthYearId } from "@/components/ringkasan/format";
import { WEALTH_LEVELS, type WealthGoalSummary } from "@/lib/ledger";
import { formatRb } from "@/lib/money";

export interface LevelCardProps {
  value: number;
  goal: WealthGoalSummary;
  className?: string;
}

interface LevelTick {
  threshold: number;
  pct: number;
  showLabel: boolean;
}

function buildLevelTicks(nextTarget: number | null): LevelTick[] {
  const maxTarget = nextTarget ?? WEALTH_LEVELS[WEALTH_LEVELS.length - 1];
  const candidates = WEALTH_LEVELS.filter((t) => t <= maxTarget);

  // Choose non-overlapping labels working backward from maxTarget so higher
  // milestones (like 10jt, 5jt, 2,5jt, 1jt) always stay readable.
  const keptForLabel = new Set<number>();
  let lastLabelPct = Number.POSITIVE_INFINITY;
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    const threshold = candidates[i];
    const pct = (threshold / maxTarget) * 100;
    if (lastLabelPct - pct >= 10) {
      keptForLabel.add(threshold);
      lastLabelPct = pct;
    }
  }

  return candidates.map((threshold) => ({
    threshold,
    pct: (threshold / maxTarget) * 100,
    showLabel: keptForLabel.has(threshold),
  }));
}

export function LevelCard({ value, goal, className }: LevelCardProps) {
  const trackMax = goal.nextTarget ?? WEALTH_LEVELS[WEALTH_LEVELS.length - 1];
  const clampedPct =
    trackMax > 0 ? Math.max(0, Math.min(100, (value / trackMax) * 100)) : 0;
  const ticks = buildLevelTicks(goal.nextTarget);

  let etaSentence: string;
  if (goal.nextTarget === null) {
    etaSentence = "Semua level sudah tembus.";
  } else if (goal.etaMonth !== null && goal.monthlyGrowth !== null) {
    etaSentence = `Kira-kira tembus ${formatRb(goal.nextTarget)} di ${shortMonthYearId(goal.etaMonth)}, kalau naik ~${formatRb(goal.monthlyGrowth)}/bulan kayak 3 bulan terakhir.`;
  } else if (goal.monthlyGrowth === null) {
    etaSentence = `Belum bisa ditebak kapan tembus ${formatRb(goal.nextTarget)}: datanya belum 3 bulan.`;
  } else {
    etaSentence = `Belum bisa ditebak kapan tembus ${formatRb(goal.nextTarget)}: 3 bulan terakhir belum naik.`;
  }

  return (
    <section
      aria-labelledby="level-kekayaan-heading"
      className={`rounded-2xl bg-sun p-5 text-on-sun shadow-[0_2px_0_rgba(31,42,92,0.12)] lg:p-6 ${className ?? ""}`}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center rounded-full bg-card px-3 py-0.5 font-stamp text-[13px] font-bold tracking-[0.06em] text-ink">
          LEVEL {goal.level}
        </span>
        <h2
          id="level-kekayaan-heading"
          className="font-display text-[22px] leading-tight font-extrabold tracking-[-0.02em] text-on-sun lg:text-[26px]"
        >
          {goal.nextTarget !== null
            ? `menuju ${formatRb(goal.nextTarget)}`
            : "Level tertinggi"}
        </h2>
      </div>

      <p className="mt-2 text-[13px] leading-snug text-on-sun/85">
        Dihitung dari total kekayaan bersih.
      </p>

      {/* Progress track */}
      <div className="mt-4">
        <div
          role="progressbar"
          aria-label="Progres menuju level berikutnya"
          aria-valuenow={Math.max(0, value)}
          aria-valuemin={0}
          aria-valuemax={trackMax}
          className="relative h-3 w-full rounded-full bg-[#FFF0BD]"
        >
          {clampedPct > 0 ? (
            <div
              className="h-full rounded-full bg-navy"
              style={{ width: `${clampedPct.toFixed(2)}%` }}
            />
          ) : null}

          {ticks.map((tick) => {
            const isEnd = tick.pct >= 99.9;
            return (
              <span
                key={`tick-${tick.threshold}`}
                aria-hidden="true"
                style={{ left: `${tick.pct.toFixed(2)}%` }}
                className={`absolute top-1/2 h-5 w-[1.5px] -translate-y-1/2 bg-on-sun/70 ${
                  isEnd ? "-translate-x-full" : "-translate-x-1/2"
                }`}
              />
            );
          })}
        </div>

        <div className="relative mt-2 h-4 w-full">
          {ticks
            .filter((t) => t.showLabel)
            .map((tick) => {
              const isEnd = tick.pct >= 99.9;
              return (
                <span
                  key={`label-${tick.threshold}`}
                  style={{ left: `${tick.pct.toFixed(2)}%` }}
                  className={`absolute top-0 text-[11px] leading-none font-bold tabular-nums text-on-sun ${
                    isEnd ? "-translate-x-full" : "-translate-x-1/2"
                  }`}
                >
                  {formatRb(tick.threshold)}
                </span>
              );
            })}
        </div>
      </div>

      <p className="mt-3 text-[13px] leading-snug text-on-sun/90">{etaSentence}</p>
    </section>
  );
}
