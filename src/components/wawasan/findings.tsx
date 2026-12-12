import type { ReactNode } from "react";
import { Stamp } from "@/components/stamp";
import type { PeriodComparison } from "@/lib/ledger";
import type { RaporMonth, WeekdayPattern } from "@/lib/insights";
import { pctChange } from "@/lib/insights";
import { formatRb } from "@/lib/money";
import { DAY_NAMES_ID, formatRatio } from "./format";

function FindingCard({
  badge,
  title,
  line,
}: {
  badge: ReactNode;
  title: string;
  line: string;
}) {
  return (
    <li className="flex items-center gap-4 rounded-2xl border border-rule bg-card px-4 py-3.5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center">
        {badge}
      </span>
      <div className="min-w-0">
        <p className="font-display text-[15px] leading-snug font-extrabold text-ink">
          {title}
        </p>
        <p className="mt-0.5 text-[13px] leading-snug text-mute">{line}</p>
      </div>
    </li>
  );
}

function lightestDay(averages: readonly number[]): number {
  let lightest = 0;
  for (let w = 1; w < averages.length; w += 1) {
    if (averages[w] < averages[lightest]) {
      lightest = w;
    }
  }
  return lightest;
}

export interface FindingsProps {
  pattern: WeekdayPattern;
  comparison: readonly PeriodComparison[];
  /** Number of expense transactions per category in the current range. */
  countByCategory: ReadonlyMap<number, number>;
  /** e.g. "1–12 Nov" */
  periodLabel: string;
  rapor: readonly RaporMonth[];
  savingsFloor: number;
  /** Short name of the viewed month, e.g. "Des". */
  shortMonth: string;
}

export function Findings({
  pattern,
  comparison,
  countByCategory,
  periodLabel,
  rapor,
  savingsFloor,
  shortMonth,
}: FindingsProps) {
  const cards: ReactNode[] = [];

  // a) weekend
  if (pattern.ratioTenths !== null) {
    const ratio = formatRatio(pattern.ratioTenths);
    if (pattern.ratioTenths >= 12) {
      const lightest = lightestDay(pattern.averages);
      cards.push(
        <FindingCard
          key="weekend"
          badge={
            <Stamp
              kind="pas"
              size={44}
              value={ratio}
              label={`Weekend ${ratio} lebih boros`}
            />
          }
          title="Weekend lebih boros"
          line={`${DAY_NAMES_ID[pattern.heaviestDay]} rata-rata ${formatRb(
            pattern.averages[pattern.heaviestDay],
          )}, ${DAY_NAMES_ID[lightest]} cuma ${formatRb(
            pattern.averages[lightest],
          )}`}
        />,
      );
    } else {
      cards.push(
        <FindingCard
          key="weekend"
          badge={
            <Stamp
              kind="hemat"
              size={44}
              value={ratio}
              label="Weekend aman"
            />
          }
          title="Weekend aman"
          line="Belanja weekend mirip hari kerja"
        />,
      );
    }
  }

  // b) category
  const hasBaseline = comparison.some((c) => c.previous > 0);
  if (hasBaseline) {
    let top: PeriodComparison | null = null;
    for (const item of comparison) {
      if (
        item.previous > 0 &&
        item.delta > 0 &&
        (top === null || item.delta > top.delta)
      ) {
        top = item;
      }
    }
    if (top !== null) {
      const pct = pctChange(top.current, top.previous) ?? 0;
      const count = countByCategory.get(top.categoryId) ?? 0;
      cards.push(
        <FindingCard
          key="category"
          badge={
            <Stamp
              kind="jebol"
              size={44}
              value={`+${pct}%`}
              label={`${top.name} naik ${pct} persen`}
            />
          }
          title={`${top.name} naik`}
          line={`${formatRb(top.current)} vs ${formatRb(
            top.previous,
          )} di ${periodLabel} \u00b7 ${count}\u00d7 beli`}
        />,
      );
    } else {
      cards.push(
        <FindingCard
          key="category"
          badge={<Stamp kind="check" size={44} label="Belanja harian turun" />}
          title="Belanja harian turun"
          line="Semua kategori sama atau lebih hemat dari bulan lalu"
        />,
      );
    }
  }

  // c) savings
  const completed = rapor.filter((r) => !r.projected).slice(-5);
  if (completed.length > 0) {
    const total = completed.length;
    const hit = completed.filter((r) => r.stamp === "hemat").length;
    const projectedMonth = rapor.find((r) => r.projected);
    const tail =
      projectedMonth === undefined
        ? ""
        : projectedMonth.stamp === "hemat"
          ? ` ${shortMonth} aman kalau jatah dijaga`
          : ` ${shortMonth} perlu direm`;
    cards.push(
      <FindingCard
        key="savings"
        badge={
          <Stamp
            kind={hit * 2 >= total ? "hemat" : "pas"}
            size={44}
            value={`${hit}/${total}`}
            label={`${hit} dari ${total} bulan tembus target nabung`}
          />
        }
        title={
          savingsFloor > 0
            ? `Nabung tembus ${formatRb(savingsFloor)}`
            : "Nabung tidak minus"
        }
        line={`${hit} dari ${total} bulan terakhir.${tail}`}
      />,
    );
  }

  if (cards.length === 0) {
    return null;
  }

  return (
    <ul
      aria-label="Temuan bulan ini"
      className="grid grid-cols-1 gap-3 lg:grid-cols-3"
    >
      {cards}
    </ul>
  );
}
