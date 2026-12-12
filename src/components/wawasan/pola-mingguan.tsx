import { stampFor, type DayStamp } from "@/lib/ledger";
import type { WeekdayPattern } from "@/lib/insights";
import { formatRb } from "@/lib/money";
import { DAY_ABBR_ID, DAY_NAMES_ID, formatRatio } from "./format";
import { Panel } from "./panel";

const PLOT_H = 170;
const LABEL_H = 18;

const BAR_CLASS: Record<DayStamp, string> = {
  hemat: "border-hemat bg-hemat-tint",
  pas: "border-pas bg-pas/20",
  jebol: "border-jebol bg-jebol/20",
};

const VALUE_CLASS: Record<DayStamp, string> = {
  hemat: "text-hemat-ink",
  pas: "text-pas-ink",
  jebol: "text-jebol-ink",
};

export interface PolaMingguanProps {
  pattern: WeekdayPattern;
  planDaily: number;
}

export function PolaMingguan({ pattern, planDaily }: PolaMingguanProps) {
  const hasData = pattern.averages.some((avg) => avg > 0);

  if (!hasData) {
    return (
      <Panel id="pola-heading" title="Pola mingguan">
        <p className="rounded-xl border border-dashed border-rule px-4 py-6 text-center text-sm leading-relaxed text-mute">
          Belum cukup data untuk pola mingguan.
        </p>
      </Panel>
    );
  }

  let scale = Math.max(planDaily, 1);
  for (const avg of pattern.averages) {
    scale = Math.max(scale, avg);
  }
  const px = (value: number) =>
    value > 0 ? Math.max(3, Math.round((value * PLOT_H) / scale)) : 0;

  const sentence =
    pattern.ratioTenths !== null && pattern.ratioTenths >= 12
      ? `Weekend ${formatRatio(pattern.ratioTenths)} lebih boros dari hari kerja. ${
          DAY_NAMES_ID[pattern.heaviestDay]
        } paling berat.`
      : pattern.ratioTenths === null
        ? `${DAY_NAMES_ID[pattern.heaviestDay]} paling berat.`
        : "Belanja weekend dan hari kerja mirip.";

  return (
    <Panel
      id="pola-heading"
      title="Pola mingguan"
      aside={
        <p className="text-xs text-mute">
          rata-rata belanja harian 8 minggu · garis putus = jatah{" "}
          {formatRb(planDaily)}
        </p>
      }
    >
      <div
        className="relative mt-2 border-b-2 border-ink"
        style={{ height: PLOT_H + LABEL_H + 6 }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 z-10 border-t-[1.5px] border-dashed border-ink"
          style={{ bottom: Math.round((planDaily * PLOT_H) / scale) }}
        />
        <ul className="flex h-full items-end gap-1.5 lg:gap-3">
          {pattern.averages.map((avg, day) => {
            const stamp = stampFor(avg, planDaily);
            return (
              <li
                key={day}
                className="flex min-w-0 flex-1 flex-col items-center justify-end"
              >
                <span
                  className={`num mb-1 text-xs leading-none ${VALUE_CLASS[stamp]}`}
                >
                  {formatRb(avg)}
                </span>
                <div
                  role="img"
                  aria-label={`${DAY_NAMES_ID[day]}: rata-rata ${formatRb(avg)}, ${stamp}`}
                  className={`w-full rounded-t-xl border-2 border-b-0 ${BAR_CLASS[stamp]}`}
                  style={{ height: px(avg) }}
                />
              </li>
            );
          })}
        </ul>
      </div>

      <ul className="mt-2 flex gap-1.5 lg:gap-3">
        {DAY_ABBR_ID.map((abbr, day) => (
          <li
            key={abbr}
            className={`flex-1 text-center font-stamp text-[13px] font-bold tracking-wide ${
              day === 0 || day === 6 ? "text-jebol-ink" : "text-mute"
            }`}
          >
            {abbr}
          </li>
        ))}
      </ul>

      <p className="mt-4 text-sm font-extrabold text-pas-ink">{sentence}</p>
    </Panel>
  );
}
